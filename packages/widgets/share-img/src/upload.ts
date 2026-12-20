import { readFile } from "node:fs/promises";

import { expandInputs } from "./files.js";
import { isRetryable, uploadBytes, uploadUrl } from "./imgur.js";
import type { ProgressFn, UploadItem, UploadResult } from "./types.js";

// Each retry round waits twice as long as the last: 2s, 4s, 8s.
const MAX_RETRIES = 3;

function retryBaseDelayMs(): number {
	return Number(process.env.SHARE_IMG_RETRY_DELAY_MS ?? 2_000);
}

export async function uploadItem(item: UploadItem): Promise<string> {
	if (item.error) {
		throw new Error(item.error);
	}
	if (item.isFile) {
		const buffer = await readFile(item.input);
		return uploadBytes(buffer);
	}
	return uploadUrl(item.input);
}

async function attempt(item: UploadItem): Promise<{ result: UploadResult; retry: boolean }> {
	try {
		return { result: { input: item.input, imgur: await uploadItem(item) }, retry: false };
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		return { result: { input: item.input, error: message }, retry: isRetryable(error) };
	}
}

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// One at a time. Each result is reported as soon as it's final; results keep input order.
export async function uploadAll(
	items: UploadItem[],
	onResult: (result: UploadResult) => void = () => {},
	progress: ProgressFn = () => {},
): Promise<UploadResult[]> {
	const results: UploadResult[] = new Array(items.length);
	let pending: number[] = [];

	for (const [index, item] of items.entries()) {
		progress(`[${index + 1}/${items.length}] Uploading ${item.input}`);
		const { result, retry } = await attempt(item);
		results[index] = result;
		if (retry) {
			progress(`[${index + 1}/${items.length}] Failed, will retry: ${result.error}`);
			pending.push(index);
		} else {
			onResult(result);
		}
	}

	for (let round = 1; round <= MAX_RETRIES && pending.length > 0; round++) {
		const delay = retryBaseDelayMs() * 2 ** (round - 1);
		const stillFailing: number[] = [];
		for (const [position, index] of pending.entries()) {
			progress(`Retry ${round}/${MAX_RETRIES} [${position + 1}/${pending.length}]: waiting ${delay / 1000}s, then uploading ${items[index].input}`);
			await sleep(delay);
			const { result, retry } = await attempt(items[index]);
			results[index] = result;
			if (retry && round < MAX_RETRIES) {
				stillFailing.push(index);
			} else {
				onResult(result);
			}
		}
		pending = stillFailing;
	}

	return results;
}

export async function uploadInputs(
	inputs: string[],
	onResult: (result: UploadResult) => void = () => {},
	progress: ProgressFn = () => {},
): Promise<UploadResult[]> {
	return uploadAll(await expandInputs(inputs, progress), onResult, progress);
}
