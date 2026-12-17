# ACE-BENCH

**Article & Cite Extraction Benchmark** for the [extract.js.org](https://extract.js.org)
packages (`extract-webpage`, `extract-pdf`, `extract-youtube`) and QwkSearch cite
search via `qwksearch-api-client`, plus a **research / queries** section over large
Quora and science question corpora.

Docs: [extract.js.org/docs/ace-bench](https://extract.js.org/docs/ace-bench)

## What it is

### Article & cite extraction

- **50 Vitest fixtures** — 20 web, 10 PDF, 10 YouTube, 10 cite-search
- **Fixture mode (default)** — offline HTML / transcript snapshots + mock
  `agentSearch` hits so CI stays deterministic
- **Live mode** — `ACE_BENCH_LIVE=1` fetches real URLs / calls the QwkSearch API

### Research / queries

- **24 563 corpus questions** — `quora-queries-15k.json` (15 000) +
  `science-queries-10k.json` (9 563) under `src/fixtures/research/`
- **Random sample of 100** per run (seedable via `ACE_BENCH_RESEARCH_SEED`)
- **Test prompts + checked prompts** — assert top search results (fixture mocks
  in CI; live `agentSearch` optional)

## Commands

```bash
cd packages/extract/ace-bench
bun install                 # from repo root
bun run test                # fixture-backed suite (extraction + research)
bun run test:live           # live URLs + QwkSearch (needs network / API key)
bun run generate:fixtures   # regenerate extraction catalog + source snapshots
```

### Live QwkSearch

```bash
export ACE_BENCH_LIVE=1
export QWKSEARCH_API_KEY=…          # or ACE_BENCH_API_KEY
# optional: export NEXT_PUBLIC_BASE_URL=https://opensourceagi.app
# optional: export ACE_BENCH_RESEARCH_SEED=ci-nightly
bun run test:live
```

Live mode uses `agentSearch` from `qwksearch-api-client`. Fixture mode never
touches the network: cite-search fixtures carry `mockResults`; research queries
use synthetic hits from `searchResearchFromFixture`.

## Layout

```
packages/extract/ace-bench/
  src/
    types.ts            # extraction fixture schema
    matchers.ts         # soft substring assertions
    runner.ts           # extract + cite-search orchestration
    cite-search.ts      # mock + live QwkSearch hooks
    research/           # research / queries benchmarking
    fixtures/catalog.ts # 50 extraction fixtures (generated)
    fixtures/sources/   # HTML / transcript snapshots
    fixtures/research/  # Quora + science query JSON corpora
  test/                 # Vitest suite
  scripts/generate-fixtures.ts
```

## Adding an extraction fixture

1. Extend `scripts/generate-fixtures.ts` (or edit sources + catalog by hand).
2. Run `bun run generate:fixtures`.
3. `bun run test` and confirm the new id passes in fixture mode.

Soft expectations use substring includes (`titleIncludes`, `content.contains`,
`resultUrlIncludes`, …) so harmless formatting drift does not flake CI.

## Research sampling

```ts
import { runResearchSample, countResearchCorpus } from "ace-bench";

countResearchCorpus(); // { quora: 15000, science: 9563, total: 24563 }

const { results, passed } = await runResearchSample({ seed: "docs-example" });
```

See [Research queries](https://extract.js.org/docs/ace-bench/research-queries).
