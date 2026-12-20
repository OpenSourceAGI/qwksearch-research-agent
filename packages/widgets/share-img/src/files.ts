import { readdir, stat } from "node:fs/promises";
import { extname, join } from "node:path";

import type { ProgressFn, UploadItem } from "./types.js";

export const IMAGE_EXTENSIONS = new Set([
	".apng", ".bmp", ".gif", ".heic", ".jpeg", ".jpg", ".png", ".svg", ".tif", ".tiff", ".webp",
]);

export async function findImages(folder: string): Promise<UploadItem[]> {
	let entries;
	try {
		entries = await readdir(folder, { withFileTypes: true });
	} catch (error) {
		return [{ input: folder, error: error instanceof Error ? error.message : String(error) }];
	}

	entries.sort((a, b) => a.name.localeCompare(b.name));

	const items: UploadItem[] = [];
	for (const entry of entries) {
		if (entry.name.startsWith(".")) {
			continue;
		}
		const path = join(folder, entry.name);
		if (entry.isDirectory()) {
			items.push(...await findImages(path));
		} else if (entry.isFile() && IMAGE_EXTENSIONS.has(extname(entry.name).toLowerCase())) {
			items.push({ input: path, isFile: true });
		}
	}
	return items;
}

export async function expandInputs(inputs: string[], progress: ProgressFn = () => {}): Promise<UploadItem[]> {
	const items: UploadItem[] = [];
	for (const input of inputs) {
		// Anything that isn't on disk, such as a URL, makes stat fail.
		const stats = await stat(input).catch(() => null);
		if (stats?.isDirectory()) {
			progress(`Scanning ${input} for images...`);
			const found = await findImages(input);
			const count = found.filter(item => !item.error).length;
			progress(`Found ${count} image${count === 1 ? "" : "s"} in ${input}`);
			items.push(...(found.length > 0 ? found : [{ input, error: "no images found in folder" }]));
		} else {
			items.push({ input, isFile: stats?.isFile() ?? false });
		}
	}
	return items;
}
