# AGENTS.md — `ace-bench`

**Read [`skills/ace-bench`](../../../skills/ace-bench/SKILL.md) first.**

ACE-BENCH (Article & Cite Extraction Benchmark): Vitest fixtures and runners for
extraction + QwkSearch cite search, plus research / queries benchmarking over
Quora + science corpora. User-facing docs ship on extract.js.org via
`packages/extract/extract-pdf/site/content/docs/ace-bench/`.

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
