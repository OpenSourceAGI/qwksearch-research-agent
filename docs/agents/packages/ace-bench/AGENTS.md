# AGENTS.md — `ace-bench`

**Read [`skills/ace-bench`](../../../../.agents/skills/ace-bench/SKILL.md) first.**

ACE-BENCH (Article & Cite Extraction Benchmark): Vitest fixtures and runners for
extraction + QwkSearch cite search. User-facing docs ship on extract.js.org via
`packages/extract-pdf/site/content/docs/ace-bench/`.

## Rules

- Keep PR CI on **fixture mode** (no `ACE_BENCH_LIVE`).
- Soft substring expectations only — no brittle full-string cite equality.
- Regenerate with `bun run generate:fixtures` when changing the catalog mix.
- When behaviour or fixture counts change, update the skill, package README and
  extract.js.org ACE-BENCH MDX in the same PR.
