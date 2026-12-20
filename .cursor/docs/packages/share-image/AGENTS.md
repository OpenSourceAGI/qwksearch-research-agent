# AGENTS.md — `share-image`

**Read [`skills/share-image`](../../../skills/share-image/SKILL.md) first.**

Anonymous Imgur upload CLI, TypeScript upload library, and a local Node HTTP API
with a Scalar demo. Published as `share-img`.

## Rules

- Shared upload logic stays in `src/*.ts`. Keep `bin/share-image.mjs` a thin
  loader so CLI flags, stdout, stderr, exit codes, and clipboard copy do not
  drift.
- Rebuild after editing `src/`. The bins import `dist/`.
- Name Imgur credentials `IMGUR_CLIENT_ID` and `IMGUR_CLIENT_SECRET` in docs.
  Do not print or commit secret values.
- The HTTP API is a localhost demo. File and folder paths are read on the
  server machine.
