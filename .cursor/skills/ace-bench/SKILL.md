---
name: ace-bench
description: Guide to ace-bench (packages/ace-bench), the ACE-BENCH Article & Cite Extraction Benchmark — 50 Vitest fixtures for webpage, PDF and YouTube extraction plus QwkSearch cite search, fixture-backed CI mocks, and ACE_BENCH_LIVE hooks. Use when adding extraction regression fixtures, debugging cite/content soft matchers, wiring live agentSearch tests, or documenting extract.js.org ACE-BENCH pages.
---

# Working With ACE-BENCH

`packages/ace-bench`, published as **ace-bench**. Vitest framework + catalog for
article and cite extraction quality across `extract-webpage`, `extract-pdf`,
`extract-youtube` and QwkSearch `agentSearch`. Docs on extract.js.org:
`packages/extract-pdf/site/content/docs/ace-bench/`.

## Setup

```bash
cd packages/ace-bench
bun run test          # 50 fixtures, offline
bun run test:live     # ACE_BENCH_LIVE=1
bun run generate:fixtures
```

```ts
import { listFixtures, runFixture, countByKind } from "ace-bench";

await runFixture(listFixtures({ ids: ["web-ocean-heat"] })[0]!);
```

## Picking the right call

| You want | Call |
| --- | --- |
| All fixtures / filter by kind | `listFixtures({ kind: "pdf" })` |
| Run one case | `runFixture(fx)` / `runFixtures(list)` |
| Soft-match only | `matchCite` / `matchContent` / `matchCiteSearch` |
| Fixture cite search | `searchCitesFromFixture(fx)` |
| Live QwkSearch search | `searchCitesLive(fx)` with `ACE_BENCH_LIVE=1` + API key |
| Counts for docs | `countByKind()` → `{ web: 20, pdf: 10, youtube: 10, "cite-search": 10 }` |

## Recipes

**CI stays offline.** Default runner reads `src/fixtures/sources/*` and
`expected.citeSearch.mockResults`. Never set `ACE_BENCH_LIVE` in PR CI.

**Live cite search.** `QWKSEARCH_API_KEY` or `ACE_BENCH_API_KEY`, optional
`NEXT_PUBLIC_BASE_URL`. `cite-search.ts` configures the shared
`qwksearch-api-client` `client` headers then calls `agentSearch`.

**Inject fakes.** Pass `extract` / `searchCites` on `AceRunnerOptions` in unit
tests without env flags.

**Regenerate catalog.** Edit `scripts/generate-fixtures.ts`, then
`bun run generate:fixtures`. Do not hand-edit `catalog.ts` unless you also update
source snapshots.

## Troubleshooting

| Symptom | Cause → fix |
| --- | --- |
| `content.notContains` fails on FOOTER_NOISE | Snapshot too short for Readability; pad paragraphs in the generator (see `padParagraph`) |
| `extract-cite` / `extract-webpage` resolve errors | Sibling `dist/` missing — `bun run build` in those packages (turbo `test` depends on `^build`) |
| Live cite-search empty / 401 | Missing API key or wrong `NEXT_PUBLIC_BASE_URL` |
| Root `bun run test` skips ace-bench | Package must stay listed in root `vitest.config.ts` `projects` |
| Docs page missing on extract.js.org | Add MDX + `meta.json` under `packages/extract-pdf/site/content/docs/ace-bench/` and the root docs `meta.json` fold |
