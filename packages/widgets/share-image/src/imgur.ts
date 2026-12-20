import sharp from "sharp";

import { getImgurClientId } from "./credentials.js";

const API_URL = "https://api.imgur.com/3/image";
const TIMEOUT_MS = 60_000;

// Retrying with the image bytes can't help when the client is rejected or rate limited.
const NO_FALLBACK_STATUSES = new Set([401, 403, 429]);

export class ImgurError extends Error {
	status: number;

	constructor(message: string, status: number) {
		super(message);
		this.name = "ImgurError";
		this.status = status;
	}
}

export function isJpeg(buffer: Buffer): boolean {
	return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
}

// JPEG files start with FF D8 FF. PNG files stay PNG; nothing is ever converted to JPEG.
export async function toPng(buffer: Buffer): Promise<Buffer> {
	if (isJpeg(buffer)) {
		return await sharp(buffer).png().toBuffer();
	}
	return buffer;
}

export async function postImage(image: string): Promise<string> {
	const response = await fetch(API_URL, {
		method: "POST",
		headers: { Authorization: `Client-ID ${getImgurClientId()}` },
		body: new URLSearchParams({ image }),
		signal: AbortSignal.timeout(TIMEOUT_MS),
	});

	const text = await response.text();
	let body: { data?: { link?: string; error?: string | { message?: string } } } | null = null;
	try {
		body = JSON.parse(text);
	} catch {
		// Rate limit and gateway errors can come back as HTML.
	}

	const link = body?.data?.link;
	if (!response.ok || !link) {
		const error = body?.data?.error;
		const reason = typeof error === "object" && error ? error.message ?? null : typeof error === "string" ? error : null;
		throw new ImgurError(reason ?? `HTTP ${response.status}`, response.status);
	}

	return link.replace(/^http:/, "https:");
}

async function downloadAsBase64(url: string): Promise<string> {
	const response = await fetch(url, {
		headers: { "User-Agent": "imgur-upload-cli/1.0" },
		signal: AbortSignal.timeout(TIMEOUT_MS),
	});
	if (!response.ok) {
		throw new Error(`HTTP ${response.status}`);
	}
	return Buffer.from(await response.arrayBuffer()).toString("base64");
}

export async function uploadUrl(input: string): Promise<string> {
	let protocol: string;
	try {
		protocol = new URL(input).protocol;
	} catch {
		throw new Error("not a valid URL or an existing file or folder");
	}

	if (protocol === "data:") {
		return postImage(input.split(",")[1] ?? "");
	}
	if (protocol !== "http:" && protocol !== "https:") {
		throw new Error(`unsupported URL scheme "${protocol}"`);
	}

	try {
		return await postImage(input);
	} catch (imgurError) {
		const status = imgurError instanceof ImgurError ? imgurError.status : undefined;
		if (status !== undefined && NO_FALLBACK_STATUSES.has(status)) {
			throw imgurError;
		}

		// Imgur couldn't fetch the URL itself, so send the image bytes instead.
		let image: string;
		try {
			image = await downloadAsBase64(input);
		} catch (downloadError) {
			const imgurMessage = imgurError instanceof Error ? imgurError.message : String(imgurError);
			const downloadMessage = downloadError instanceof Error ? downloadError.message : String(downloadError);
			// Keep the Imgur error as the cause so a rate limit or outage is still retried.
			throw new Error(`Imgur: ${imgurMessage}; direct download: ${downloadMessage}`, {
				cause: imgurError,
			});
		}
		const bytes = Buffer.from(image, "base64");
		const png = await toPng(bytes);
		return postImage(png.toString("base64"));
	}
}

export async function uploadBytes(buffer: Buffer): Promise<string> {
	const png = await toPng(buffer);
	return postImage(png.toString("base64"));
}

// Failures worth another try: timeouts, network errors, rate limits and server errors.
// A bad image, a missing file or a rejected client fails the same way every time.
export function isRetryable(error: unknown): boolean {
	if (!error || typeof error !== "object") {
		return false;
	}
	const err = error as { name?: string; message?: string; cause?: unknown };
	if (err.name === "TimeoutError" || err.name === "AbortError" || error instanceof TypeError) {
		return true;
	}
	if (error instanceof ImgurError) {
		return error.status === 408 || error.status === 429 || error.status >= 500 || /over capacity/i.test(error.message);
	}
	return isRetryable(err.cause);
}
