# ACE-BENCH

**Article & Cite Extraction Benchmark** for the [extract.js.org](https://extract.js.org)
packages (`extract-webpage`, `extract-pdf`, `extract-youtube`) and QwkSearch cite
search via `qwksearch-api-client`.

Docs: [extract.js.org/docs/ace-bench](https://extract.js.org/docs/ace-bench)

## What it is

- **50 Vitest fixtures** — 20 web, 10 PDF, 10 YouTube, 10 cite-search
- **Fixture mode (default)** — offline HTML / transcript snapshots + mock
  `agentSearch` hits so CI stays deterministic
- **Live mode** — `ACE_BENCH_LIVE=1` fetches real URLs / calls the QwkSearch API

## Commands

```bash
cd packages/ace-bench
bun install                 # from repo root
bun run test                # fixture-backed suite
bun run test:live           # live URLs + QwkSearch (needs network / API key)
bun run generate:fixtures   # regenerate catalog + source snapshots
```

### Live QwkSearch cite search

```bash
export ACE_BENCH_LIVE=1
export QWKSEARCH_API_KEY=…          # or ACE_BENCH_API_KEY
# optional: export NEXT_PUBLIC_BASE_URL=https://opensourceagi.app
bun run test:live
```

Live mode uses `agentSearch` from `qwksearch-api-client`. Fixture mode never
touches the network for cite-search: each fixture carries `mockResults`.

## Layout

```
packages/ace-bench/
  src/
    types.ts            # fixture schema
    matchers.ts         # soft substring assertions
    runner.ts           # extract + cite-search orchestration
    cite-search.ts      # mock + live QwkSearch hooks
    fixtures/catalog.ts # 50 fixtures (generated)
    fixtures/sources/   # HTML / transcript snapshots
  test/                 # Vitest suite
  scripts/generate-fixtures.ts
```

## Adding a fixture

1. Extend `scripts/generate-fixtures.ts` (or edit sources + catalog by hand).
2. Run `bun run generate:fixtures`.
3. `bun run test` and confirm the new id passes in fixture mode.

Soft expectations use substring includes (`titleIncludes`, `content.contains`,
`resultUrlIncludes`, …) so harmless formatting drift does not flake CI.
