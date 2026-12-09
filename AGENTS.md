# AGENTS.md — QwkSearch research-agent monorepo

Source of truth for coding agents (Cursor, Claude Code, Codex, Gemini CLI).
Thin adapters: `CLAUDE.md` and `GEMINI.md` import this file. Deep notes live
under [`docs/agents/`](docs/agents/); package workflows live under
[`.agents/skills/`](.agents/skills/).

## Ground rules

1. **Bun at the repo root** — never npm/yarn/pnpm here. Exceptions with their
   own lockfiles: `apps/qwk-in-lobe/` (pnpm) and `apps/qwksearch-browser-ext`
   (also named `qwksearch-ext` in some docs).
2. **Find the owning package first.** Apps mostly wire packages together.
   Chat/search UI → `packages/research-agent-ui`. Document editor →
   `packages/reason-editor`. Routes/auth/DB → `apps/qwksearch-web`.
3. **Read the skill before re-deriving behaviour.**
   `.agents/skills/<name>/SKILL.md` is written from source. Start at
   [qwksearch-monorepo](.agents/skills/qwksearch-monorepo/SKILL.md) when you
   do not know which layer owns a change.
4. **Sibling packages consume built `dist/`.** After editing a package another
   package imports, rebuild it before debugging "stale" behaviour. See
   [docs/agents/architecture/monorepo.md](docs/agents/architecture/monorepo.md).
5. **Never commit secrets**, credentials, private keys, or build output.
   Worker secrets go through `wrangler secret put`.
6. **Update docs with behaviour.** Same PR: package `readme.md`, matching
   skill, and any affected `qwksearch-help-docs` page.

## Commands

```bash
bun install                     # bun only at repo root
bun run dev                     # turbo dev --filter=qwksearch-web
bun run dev:editor              # REASON editor standalone
bun run build                   # turbo build
bun run test                    # vitest (root config)
cd packages/<name> && bun run test   # faster while iterating
```

## Where things live

| Kind | Home |
| --- | --- |
| User / operator docs (served at `/docs`) | `packages/qwksearch-help-docs/content/docs/**` |
| Agent bootstrap (this file) | `AGENTS.md` |
| Architecture + per-workspace agent notes | `docs/agents/**` |
| Agent skills (shared) | `.agents/skills/<name>/` |
| Skill discovery symlinks | `skills` → `.agents/skills`; `.claude/skills` and `.cursor/skills` → same |

Do **not** put user-facing prose in a new root `docs/` tree outside
`docs/agents/`. User docs belong in `qwksearch-help-docs`.

## Product shells

| App | Edit here for |
| --- | --- |
| `apps/qwksearch-web` | Routes, `/api`, auth, D1. Notes: [docs/agents/apps/qwksearch-web](docs/agents/apps/qwksearch-web/AGENTS.md), [web-app.md](docs/agents/architecture/web-app.md) |
| `apps/qwksearch-desktop` | Tauri hotkey/tray/autostart. [AGENTS.md](docs/agents/apps/qwksearch-desktop/AGENTS.md) |
| `apps/qwksearch-browser-ext` | WXT extension entrypoints; own pnpm lockfile. [AGENTS.md](docs/agents/apps/qwksearch-ext/AGENTS.md) |
| `apps/qwk-vscode-ext` | Extension host + two webviews. [AGENTS.md](docs/agents/apps/qwk-vscode-ext/AGENTS.md) |
| `apps/qwk-in-lobe` | Separate pnpm LobeHub workspace — read **its** `AGENTS.md` first |

## Commits and PRs

Gitmoji + conventional commits, lowercase subject, imperative mood
(`✨ feat(scope): …`). Scope is the package or app name without a redundant
prefix. Target `master`. One concern per PR. Say what changed, why, which
workspaces are affected, and whether a published package needs a version bump.

## Architecture notes

| Note | Covers |
| --- | --- |
| [overview.md](docs/agents/architecture/overview.md) | Product map, request path, apps and packages |
| [monorepo.md](docs/agents/architecture/monorepo.md) | Workspaces, turbo, the `dist` trap |
| [conventions.md](docs/agents/architecture/conventions.md) | Style, commits, tests, CI, security |
| [documentation.md](docs/agents/architecture/documentation.md) | Where docs and skills go |
| [web-app.md](docs/agents/architecture/web-app.md) | Cloudflare Workers / vinext gotchas |

Per-package agent notes mirror the workspace path under
`docs/agents/packages/<name>/AGENTS.md`.

## Cursor / Claude layout

- **Skills:** canonical tree is `.agents/skills/`. Cursor loads it directly;
  `.cursor/skills` and `.claude/skills` are symlinks so both tools see one tree.
  Root `skills` is also a symlink for `npx skills` and existing README links.
- **Rules:** project-wide guidance stays in this file. Cursor-scoped rules live
  in `.cursor/rules/*.mdc`.
- **Commands / subagents:** none were present under `.claude/commands` or
  `.claude/agents` at migration time. If added later, mirror into
  `.cursor/commands` and `.cursor/agents` with Cursor model/tool fields.
- **Hooks:** do not invent Cursor hooks. Claude Code permissions remain in
  `.claude/settings.json`; enforce the same intent with CI and pre-commit
  where needed (no secrets in the tree, frozen lockfile, package tests).

## Name collision

The product has a user-facing **Skills & Memory** settings panel. When a user
says "add a skill", they usually mean that feature or a tool in
`chat-agent-toolkit` — **not** a file under `.agents/skills/`.
