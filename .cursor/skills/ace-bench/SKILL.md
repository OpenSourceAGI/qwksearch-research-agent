---
name: ace-bench
description: Guide to ace-bench (packages/extract/ace-bench), the ACE-BENCH Article & Cite Extraction Benchmark — 50 Vitest fixtures for webpage, PDF and YouTube extraction plus QwkSearch cite search, plus research/queries benchmarking over Quora+science corpora (random-100 sampling, test/checked prompts). Fixture-backed CI mocks and ACE_BENCH_LIVE hooks. Use when adding extraction regression fixtures, research query bench cases, debugging cite/content/research soft matchers, wiring live agentSearch tests, or documenting extract.js.org ACE-BENCH pages.
---

# Working With ACE-BENCH

`packages/extract/ace-bench`, published as **ace-bench**. Vitest framework + catalog for
article and cite extraction quality across `extract-webpage`, `extract-pdf`,
`extract-youtube` and QwkSearch `agentSearch`, plus a **research / queries**
section over large question corpora. Docs on extract.js.org:
`packages/extract/extract-pdf/site/content/docs/ace-bench/`.

## Setup

```bash
cd packages/extract/ace-bench
bun run test          # extraction fixtures + research sample, offline
bun run test:live     # ACE_BENCH_LIVE=1
bun run generate:fixtures
```

```ts
import { listFixtures, runFixture, countByKind, runResearchSample } from "ace-bench";

await runFixture(listFixtures({ ids: ["web-ocean-heat"] })[0]!);
await runResearchSample({ seed: "ci" });
```

## Picking the right call

| You want | Call |
| --- | --- |
| All extraction fixtures / filter by kind | `listFixtures({ kind: "pdf" })` |
| Run one extraction case | `runFixture(fx)` / `runFixtures(list)` |
| Soft-match only | `matchCite` / `matchContent` / `matchCiteSearch` / `matchResearchResults` |
| Fixture cite search | `searchCitesFromFixture(fx)` |
| Live QwkSearch search | `searchCitesLive(fx)` / `searchResearchLive(prompt)` with `ACE_BENCH_LIVE=1` + API key |
| Extraction counts for docs | `countByKind()` → `{ web: 20, pdf: 10, youtube: 10, "cite-search": 10 }` |
| Full research corpus | `loadResearchCorpus()` / `countResearchCorpus()` → 24 563 |
| Random 100 research sample | `sampleResearchQueries()` / `runResearchSample()` |

## Recipes

**CI stays offline.** Default runner reads `src/fixtures/sources/*`,
`expected.citeSearch.mockResults`, and synthesizes research mocks via
`searchResearchFromFixture`. Never set `ACE_BENCH_LIVE` in PR CI.

**Live cite / research search.** `QWKSEARCH_API_KEY` or `ACE_BENCH_API_KEY`,
optional `NEXT_PUBLIC_BASE_URL`. Optional `ACE_BENCH_RESEARCH_SEED` for
reproducible research sampling. Both cite-search and research use
`qwksearch-api-client` `agentSearch`.

**Inject fakes.** Pass `extract` / `searchCites` on `AceRunnerOptions`, or
`search` / `buildCheckedPrompt` on `ResearchRunnerOptions`, in unit tests
without env flags.

**Regenerate extraction catalog.** Edit `scripts/generate-fixtures.ts`, then
`bun run generate:fixtures`. Do not hand-edit `catalog.ts` unless you also update
source snapshots. Research corpora are the JSON files under
`src/fixtures/research/` — do not subsample them; sampling is runtime-only.

## Research / queries section

- Corpus: `quora-queries-15k.json` (15 000) + `science-queries-10k.json` (9 563)
- Each run: Fisher–Yates sample of **100** → test prompt + checked prompt →
  assert top hits (`minResults`, title/url, query-token overlap)
- Docs: `packages/extract/extract-pdf/site/content/docs/ace-bench/research-queries.mdx`

## Troubleshooting

| Symptom | Cause → fix |
| --- | --- |
| `content.notContains` fails on FOOTER_NOISE | Snapshot too short for Readability; pad paragraphs in the generator (see `padParagraph`) |
| `extract-cite` / `extract-webpage` resolve errors | Sibling `dist/` missing — `bun run build` in those packages (turbo `test` depends on `^build`) |
| Live cite-search / research empty / 401 | Missing API key or wrong `NEXT_PUBLIC_BASE_URL` |
| Research sample not reproducible | Set `seed` or `ACE_BENCH_RESEARCH_SEED` |
| Root `bun run test` skips ace-bench | Package must stay listed in root `vitest.config.ts` `projects` |
| Docs page missing on extract.js.org | Add MDX + `meta.json` under `packages/extract/extract-pdf/site/content/docs/ace-bench/` and the root docs `meta.json` fold |
