---
name: share-image
description: Guide to share-img (packages/widgets/share-image), the Node 18+ CLI and local HTTP API that upload images to Imgur anonymously by URL, file, or folder, convert JPEG to PNG, retry timeouts and rate limits, copy Imgur links to the clipboard, and serve a Scalar API demo. Use when changing share-img flags or stdout, when the CLI cannot find dist after a TypeScript edit, when adding an upload input type, or when running the Scalar demo.
---

# Working With share-image

`packages/widgets/share-image`, published as **share-img**. Shared Imgur upload
logic is TypeScript under `src/`. `bin/share-image.mjs` is a thin Node entry that
loads `dist/cli.js` so flags, stdout/stderr, exit codes, and clipboard copy stay
the same. `bin/share-image-api.mjs` starts the local HTTP API.

## Setup

```bash
cd packages/widgets/share-image
bun run build
```

`dist/` is gitignored. The CLI and API bins exit 1 with a build hint if `dist/`
is missing. Tests run `bun run build` first.

Credentials: `IMGUR_CLIENT_ID` and `IMGUR_CLIENT_SECRET`. Do not print or commit
those values.

## Which call to reach for

| Need | Call |
| --- | --- |
| CLI | `node bin/share-image.mjs [--json] <url\|file\|folder> [...]` |
| Upload from code | `uploadInputs(inputs)` from `share-img` after build |
| Local HTTP API + Scalar | `bun run demo:api` then `http://127.0.0.1:3456/docs` |
| Real upload check | `bun run demo` |

`POST /v1/upload` takes `{ "input": "..." }` or `{ "inputs": ["..."] }`. File and
folder paths are read on the machine running the demo server.

## Recipes

**Keep CLI behaviour.** Change upload rules in `src/imgur.ts`, `src/files.ts`,
and `src/upload.ts`. Leave `src/cli.ts` in charge of argv, stdout, stderr, exit
codes, and clipboard. Rebuild before re-running the CLI tests.

**Change the Scalar demo.** Edit `src/api.ts`, `src/openapi.ts`, and
`src/scalar.ts`. Keep the OpenAPI description naming `IMGUR_CLIENT_ID` and
`IMGUR_CLIENT_SECRET` only.

## Troubleshooting

| Symptom | Cause → fix |
| --- | --- |
| `share-img is not built` | `dist/` is missing. Run `bun run build` in the package. |
| CLI tests fail after a `src/` edit | Rebuild, then `bun run test`. Sibling packages consume `dist/`. |
| Scalar page is blank | The demo loads `@scalar/api-reference` from the jsDelivr CDN. |
| `429` on a small batch | The built-in client ID is shared. Set `IMGUR_CLIENT_ID`. |
