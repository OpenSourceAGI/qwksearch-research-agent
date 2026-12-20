import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

import { DEFAULT_PORT, openApiSpec } from "./openapi.js";
import { scalarDocsHtml } from "./scalar.js";
import { uploadInputs } from "./upload.js";

const MAX_BODY_BYTES = 25 * 1024 * 1024;

function send(res: ServerResponse, status: number, body: string, contentType: string): void {
	res.writeHead(status, {
		"Content-Type": contentType,
		"Access-Control-Allow-Origin": "*",
		"Access-Control-Allow-Methods": "GET,POST,OPTIONS",
		"Access-Control-Allow-Headers": "Content-Type",
	});
	res.end(body);
}

function sendJson(res: ServerResponse, status: number, value: unknown): void {
	send(res, status, JSON.stringify(value, null, 2), "application/json; charset=utf-8");
}

async function readBody(req: IncomingMessage): Promise<Buffer> {
	const chunks: Buffer[] = [];
	let size = 0;
	for await (const chunk of req) {
		const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
		size += buffer.length;
		if (size > MAX_BODY_BYTES) {
			throw new Error("request body too large");
		}
		chunks.push(buffer);
	}
	return Buffer.concat(chunks);
}

function inputsFromBody(body: unknown): string[] | null {
	if (!body || typeof body !== "object") {
		return null;
	}
	const record = body as { input?: unknown; inputs?: unknown };
	if (typeof record.input === "string" && record.input.length > 0 && record.inputs === undefined) {
		return [record.input];
	}
	if (Array.isArray(record.inputs) && record.inputs.length > 0 && record.inputs.every(item => typeof item === "string")) {
		return record.inputs;
	}
	return null;
}

export async function handleRequest(req: IncomingMessage, res: ServerResponse, port = DEFAULT_PORT): Promise<void> {
	const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "127.0.0.1"}`);

	if (req.method === "OPTIONS") {
		send(res, 204, "", "text/plain");
		return;
	}

	if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/docs")) {
		send(res, 200, scalarDocsHtml("/openapi.json"), "text/html; charset=utf-8");
		return;
	}

	if (req.method === "GET" && url.pathname === "/openapi.json") {
		sendJson(res, 200, openApiSpec(port));
		return;
	}

	if (req.method === "GET" && url.pathname === "/health") {
		sendJson(res, 200, { ok: true });
		return;
	}

	if (req.method === "GET" && url.pathname === "/favicon.ico") {
		send(res, 204, "", "image/x-icon");
		return;
	}

	if (req.method === "POST" && url.pathname === "/v1/upload") {
		let parsed: unknown;
		try {
			parsed = JSON.parse((await readBody(req)).toString("utf8") || "null");
		} catch {
			sendJson(res, 400, { error: "Request body must be JSON" });
			return;
		}

		const inputs = inputsFromBody(parsed);
		if (!inputs) {
			sendJson(res, 400, { error: "Provide input as a string or inputs as a non-empty string array" });
			return;
		}

		const results = await uploadInputs(inputs);
		const failed = results.some(result => result.error);
		sendJson(res, failed ? 502 : 200, { results });
		return;
	}

	sendJson(res, 404, { error: "Not found" });
}

export function createShareImageServer(port = DEFAULT_PORT): Server {
	return createServer((req, res) => {
		handleRequest(req, res, port).catch(error => {
			const message = error instanceof Error ? error.message : String(error);
			if (!res.headersSent) {
				sendJson(res, 500, { error: message });
			} else {
				res.end();
			}
		});
	});
}

export function listenPort(): number {
	const raw = process.env.SHARE_IMG_PORT ?? process.env.PORT ?? String(DEFAULT_PORT);
	const port = Number(raw);
	return Number.isFinite(port) && port > 0 ? port : DEFAULT_PORT;
}

export async function startServer(port = listenPort()): Promise<Server> {
	const server = createShareImageServer(port);
	await new Promise<void>((resolveListen, reject) => {
		server.once("error", reject);
		server.listen(port, "127.0.0.1", () => resolveListen());
	});
	console.error(`share-img API listening on http://127.0.0.1:${port}`);
	console.error(`Scalar demo: http://127.0.0.1:${port}/docs`);
	return server;
}

const entry = process.argv[1] ? pathToFileURL(resolve(process.argv[1])).href : "";
if (import.meta.url === entry) {
	await startServer();
}
