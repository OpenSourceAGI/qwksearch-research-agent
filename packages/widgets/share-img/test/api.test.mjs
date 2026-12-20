import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";

import sharp from "sharp";

import { createShareImageServer } from "../dist/api.js";

const IMAGE_URL = "https://example.com/a.png";
const IMAGE_BYTES = "fake image bytes";
const IMAGE_BASE64 = Buffer.from(IMAGE_BYTES).toString("base64");

const originalFetch = globalThis.fetch;
const routes = new Map();

function jsonResponse(body, status = 200) {
	return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
}

before(() => {
	globalThis.fetch = async (url, init = {}) => {
		const href = String(url);
		if (href.startsWith("http://127.0.0.1") || href.startsWith("http://localhost")) {
			return originalFetch(url, init);
		}
		const method = init.method ?? "GET";
		const image = init.body?.get?.("image");
		const key = method === "POST" ? `POST ${image}` : `GET ${href}`;
		const route = routes.get(key);
		if (!route) {
			throw new Error(`unmatched mock request: ${key}`);
		}
		if (route.networkError) {
			throw new TypeError(route.networkError);
		}
		return jsonResponse(route.body ?? "", route.status ?? 200);
	};
});

after(() => {
	globalThis.fetch = originalFetch;
});

async function withServer(callback) {
	const server = createShareImageServer(0);
	await new Promise((resolve, reject) => {
		server.once("error", reject);
		server.listen(0, "127.0.0.1", resolve);
	});
	const { port } = server.address();
	try {
		return await callback(`http://127.0.0.1:${port}`);
	} finally {
		await new Promise(resolve => server.close(resolve));
	}
}

async function request(base, path, init) {
	const response = await originalFetch(`${base}${path}`, init);
	const text = await response.text();
	const contentType = response.headers.get("content-type") ?? "";
	return {
		status: response.status,
		text,
		json: contentType.includes("application/json") ? JSON.parse(text) : null,
	};
}

describe("share-img HTTP API", () => {
	test("serves Scalar docs and the OpenAPI spec", async () => {
		await withServer(async base => {
			const docs = await request(base, "/docs");
			assert.equal(docs.status, 200);
			assert.match(docs.text, /@scalar\/api-reference/);
			assert.match(docs.text, /\/openapi\.json/);

			const spec = await request(base, "/openapi.json");
			assert.equal(spec.status, 200);
			assert.equal(spec.json.paths["/v1/upload"].post.operationId, "uploadImages");
			assert.match(JSON.stringify(spec.json), /IMGUR_CLIENT_ID/);
			assert.match(JSON.stringify(spec.json), /IMGUR_CLIENT_SECRET/);
		});
	});

	test("uploads a URL and returns the Imgur link", async () => {
		routes.clear();
		routes.set(`POST ${IMAGE_URL}`, { body: { data: { link: "https://i.imgur.com/abc.png" } } });
		await withServer(async base => {
			const response = await request(base, "/v1/upload", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ input: IMAGE_URL }),
			});
			assert.equal(response.status, 200);
			assert.deepEqual(response.json, {
				results: [{ input: IMAGE_URL, imgur: "https://i.imgur.com/abc.png" }],
			});
		});
	});

	test("rejects a body with no inputs", async () => {
		await withServer(async base => {
			const response = await request(base, "/v1/upload", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({}),
			});
			assert.equal(response.status, 400);
			assert.match(response.json.error, /input/);
		});
	});

	test("uploads a local JPEG after converting it to PNG", async () => {
		const dir = await mkdtemp(join(tmpdir(), "share-image-api-"));
		try {
			const jpegPath = join(dir, "photo.jpg");
			await sharp({
				create: { width: 1, height: 1, channels: 3, background: { r: 255, g: 0, b: 0 } },
			})
				.jpeg()
				.toFile(jpegPath);
			const expectedPng = await sharp(await readFile(jpegPath)).png().toBuffer();
			routes.clear();
			routes.set(`POST ${expectedPng.toString("base64")}`, { body: { data: { link: "http://i.imgur.com/jpg.png" } } });

			await withServer(async base => {
				const response = await request(base, "/v1/upload", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ inputs: [jpegPath] }),
				});
				assert.equal(response.status, 200);
				assert.equal(response.json.results[0].imgur, "https://i.imgur.com/jpg.png");
			});
		} finally {
			await rm(dir, { recursive: true, force: true });
		}
	});

	test("returns 502 when an upload fails", async () => {
		routes.clear();
		routes.set(`POST ${IMAGE_BASE64}`, { status: 400, body: { data: { error: "Bad image" } } });
		const input = `data:image/png;base64,${IMAGE_BASE64}`;
		await withServer(async base => {
			const response = await request(base, "/v1/upload", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ inputs: [input] }),
			});
			assert.equal(response.status, 502);
			assert.equal(response.json.results[0].error, "Bad image");
		});
	});

	test("health check", async () => {
		await withServer(async base => {
			const response = await request(base, "/health");
			assert.equal(response.status, 200);
			assert.deepEqual(response.json, { ok: true });
		});
	});
});
