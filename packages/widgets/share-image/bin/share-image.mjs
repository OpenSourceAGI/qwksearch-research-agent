#!/usr/bin/env node
// Thin CLI entry. Shared Imgur upload logic lives in TypeScript under src/.

import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const distCli = join(dirname(fileURLToPath(import.meta.url)), "../dist/cli.js");
if (!existsSync(distCli)) {
	console.error("share-img is not built. From packages/widgets/share-image run: bun run build");
	process.exit(1);
}

const { runCli } = await import(distCli);
await runCli(process.argv.slice(2));
