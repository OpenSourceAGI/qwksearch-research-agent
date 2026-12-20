#!/usr/bin/env node
// Local Node.js HTTP API with a Scalar reference UI at /docs.

import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const distApi = join(dirname(fileURLToPath(import.meta.url)), "../dist/api.js");
if (!existsSync(distApi)) {
	console.error("share-img is not built. From packages/widgets/share-image run: bun run build");
	process.exit(1);
}

const { startServer } = await import(distApi);
await startServer();
