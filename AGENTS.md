# AGENTS.md — QwkSearch research-agent monorepo

Source of truth for coding agents (Cursor, Claude Code, Codex, Gemini CLI).
Thin adapters: `CLAUDE.md` and `GEMINI.md` import this file. Deep notes live
under [`.cursor/docs/`](.cursor/docs/); package workflows live under
[`.cursor/skills/`](.cursor/skills/).

## Ground rules

1. **Bun at the repo root** — never npm/yarn/pnpm here. Exceptions with their
   own lockfiles: `apps/qwk-in-lobe/` (pnpm) and `apps/qwksearch-browser-ext`
   (also named `qwksearch-ext` in some docs).
2. **Find the owning package first.** Apps mostly wire packages together.
   Chat/search UI → `packages/ui/research-agent-ui`. Document editor →
   `packages/ui/reason-editor`. Routes/auth/DB → `apps/qwksearch-web`.
3. **Read the skill before re-deriving behaviour.**
   `.cursor/skills/<name>/SKILL.md` is written from source. Start at
   [qwksearch-monorepo](.cursor/skills/qwksearch-monorepo/SKILL.md) when you
   do not know which layer owns a change.
4. **Sibling packages consume built `dist/`.** After editing a package another
   package imports, rebuild it before debugging "stale" behaviour. See
   [.cursor/docs/architecture/monorepo.md](.cursor/docs/architecture/monorepo.md).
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
cd packages/<category>/<name> && bun run test   # faster while iterating
```

## Where things live

| Kind | Home |
| --- | --- |
| User / operator docs (served at `/docs`) | `packages/platform/qwksearch-help-docs/content/docs/**` |
| Agent bootstrap (this file) | `AGENTS.md` |
| Architecture + per-workspace agent notes | `.cursor/docs/**` |
| Agent skills | `.cursor/skills/<name>/` |
| Cursor rules | `.cursor/rules/*.mdc` |
| Skill discovery symlink | `skills` → `.cursor/skills` (for `npx skills` and package README links) |

Do **not** put user-facing prose under a root `docs/` tree. User docs belong in
`qwksearch-help-docs`. Agent-only notes stay under `.cursor/docs/`.

## Product shells

| App | Edit here for |
| --- | --- |
| `apps/qwksearch-web` | Routes, `/api`, auth, D1. Notes: [.cursor/docs/apps/qwksearch-web](.cursor/docs/apps/qwksearch-web/AGENTS.md), [web-app.md](.cursor/docs/architecture/web-app.md) |
| `apps/qwksearch-desktop` | Tauri hotkey/tray/autostart. [AGENTS.md](.cursor/docs/apps/qwksearch-desktop/AGENTS.md) |
| `apps/qwksearch-browser-ext` | WXT extension entrypoints; own pnpm lockfile. [AGENTS.md](.cursor/docs/apps/qwksearch-ext/AGENTS.md) |
| `apps/qwk-vscode-ext` | Extension host + two webviews. [AGENTS.md](.cursor/docs/apps/qwk-vscode-ext/AGENTS.md) |
| `apps/qwk-in-lobe` | Separate pnpm LobeHub workspace — read **its** `AGENTS.md` first |

## Commits and PRs

Gitmoji + conventional commits, lowercase subject, imperative mood
(`✨ feat(scope): …`). Scope is the package or app name without a redundant
prefix. Target `master`. One concern per PR. Say what changed, why, which
workspaces are affected, and whether a published package needs a version bump.

## Architecture notes

| Note | Covers |
| --- | --- |
| [overview.md](.cursor/docs/architecture/overview.md) | Product map, request path, apps and packages |
| [monorepo.md](.cursor/docs/architecture/monorepo.md) | Workspaces, turbo, the `dist` trap |
| [conventions.md](.cursor/docs/architecture/conventions.md) | Style, commits, tests, CI, security |
| [documentation.md](.cursor/docs/architecture/documentation.md) | Where docs and skills go |
| [web-app.md](.cursor/docs/architecture/web-app.md) | Cloudflare Workers / vinext gotchas |

Per-package agent notes mirror the workspace path under
`.cursor/docs/packages/<name>/AGENTS.md`.

## Cursor layout

- **Skills:** canonical tree is `.cursor/skills/`. Root `skills` is a symlink
  for `npx skills` and existing package README links.
- **Deep notes:** architecture and per-workspace guides live in `.cursor/docs/`.
- **Rules:** project-wide guidance stays in this file. Cursor-scoped rules live
  in `.cursor/rules/*.mdc`.
- **Commands / subagents:** add under `.cursor/commands` / `.cursor/agents` if
  needed (none checked in today).
- **Hooks / Claude permissions:** do not invent Cursor hooks. Keep secrets out
  of the tree via CI and pre-commit (frozen lockfile, package tests). There is
  no separate `.claude/` or `.agents/` tree in this repo.

## Name collision

The product has a user-facing **Skills & Memory** settings panel. When a user
says "add a skill", they usually mean that feature or a tool in
`chat-agent-toolkit` — **not** a file under `.cursor/skills/`.
