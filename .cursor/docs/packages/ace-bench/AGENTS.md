# AGENTS.md — `ace-bench`

**Read [`skills/ace-bench`](../../../skills/ace-bench/SKILL.md) first.**

ACE-BENCH (Article & Cite Extraction Benchmark): Vitest fixtures and runners for
extraction + QwkSearch cite search, plus research / queries benchmarking over
Quora + science corpora, plus Parallel Search Evals (DSQA + text-only HLE)
through `vendor/parallel-search-evals`. User-facing docs ship on extract.js.org
via `packages/extract/extract-pdf/site/content/docs/ace-bench/`.

## Rules

- Keep PR CI on **fixture mode** (no `ACE_BENCH_LIVE`).
- Soft substring / token-overlap expectations only — no brittle full-string
  cite equality.
- Regenerate extraction fixtures with `bun run generate:fixtures` when changing
  the catalog mix.
- Research corpora under `src/fixtures/research/` must keep **all** JSON
  questions; runtime sampling draws 100 — do not shrink the committed files.
- When behaviour, fixture counts, or research corpus/sampling change, update the
  skill, package README and extract.js.org ACE-BENCH MDX in the same PR.
- Keep Parallel Search Evals corpora **out of git**. Do not download or
  redistribute HLE/DSQA. Default tests use synthetic fixtures only.
- Do not start Vast.ai or model-training jobs from ACE-BENCH. Fine-tune evals
  target an already served OpenAI-compatible endpoint.
- Never commit secrets. Credential values stay in the process environment;
  docs and CLI examples name env vars only.
