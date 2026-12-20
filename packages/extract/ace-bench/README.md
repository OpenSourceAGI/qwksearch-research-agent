# ACE-BENCH

**Article & Cite Extraction Benchmark** for the [extract.js.org](https://extract.js.org)
packages (`extract-webpage`, `extract-pdf`, `extract-youtube`) and QwkSearch cite
search via `qwksearch-api-client`, plus a **research / queries** section over large
Quora and science question corpora, and **Parallel Search Evals** (DSQA +
text-only HLE) through the vendored official harness.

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

### Parallel Search Evals

- Vendored harness: `vendor/parallel-search-evals` (MIT, revision
  `6d29a42263c24be96211e757940c604fca941972`)
- Suites: `dsqa` (900) and `hle` (text-only, `image=""`; 2158 eligible)
- Modes: `baseline`, `parallel-fast`, `parallel-basic`, `parallel-advanced`,
  `parallel-turbo`
- Grading: official prompts, GPT-6 Sol judge, `OPENAI_API_KEY`
- Search modes: `PARALLEL_API_KEY`
- Corpora are **not** bundled. Pass a local `source`. Do not download or
  redistribute HLE/DSQA from this package.
- Fine-tuned Vast.ai checkpoints: `provider=compatible` against an already
  served OpenAI-compatible endpoint. Custom training data stays local.

## Commands

```bash
cd packages/extract/ace-bench
bun install                 # from repo root
bun run test                # fixture-backed suite (extraction + research)
bun run test:live           # live URLs + QwkSearch (needs network / API key)
bun run generate:fixtures   # regenerate extraction catalog + source snapshots
bun run parallel-search-evals -- --help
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
    parallel-search/    # Parallel Search Evals wrapper
    fixtures/catalog.ts # 50 extraction fixtures (generated)
    fixtures/sources/   # HTML / transcript snapshots
    fixtures/research/  # Quora + science query JSON corpora
    fixtures/parallel-search/  # synthetic DSQA / HLE / train fixtures
  vendor/parallel-search-evals/  # official MIT harness (no corpora)
  test/                 # Vitest suite
  scripts/generate-fixtures.ts
  scripts/run-parallel-search-evals.ts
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

## Parallel Search Evals

Default CI never needs live keys or private corpora. Synthetic fixtures under
`src/fixtures/parallel-search/` cover source inspection and CLI construction.

```bash
# Inspect a local operator-supplied export (no provider calls)
bun run parallel-search-evals -- --inspect --suite dsqa --source /absolute/path/DSQA-full.csv

# Dry-run a three-question smoke against a served fine-tune
bun run parallel-search-evals -- --finetune \
  --training-data /absolute/path/custom-train.jsonl \
  --base-url https://your-served-endpoint.example/v1 \
  --model your-finetune-id --api chat --max-tokens 4096 \
  --api-key-env COMPATIBLE_API_KEY \
  --suite dsqa --search-engine baseline \
  --source /absolute/path/DSQA-full.csv --limit 3 --max-workers 1
```

Add `--execute` only after `OPENAI_API_KEY` (grader), the compatible-route key
(`COMPATIBLE_API_KEY` or your `api_key_env` name), and, for search modes,
`PARALLEL_API_KEY` are set in the process environment. Set values privately;
never paste them into the command.

Install the vendored harness before `--execute`:

```bash
cd vendor/parallel-search-evals
uv sync --frozen --python 3.12
```

See [Parallel Search Evals](https://extract.js.org/docs/ace-bench/parallel-search-evals)
and [Fine-tuned models](https://extract.js.org/docs/ace-bench/fine-tuned-models).
