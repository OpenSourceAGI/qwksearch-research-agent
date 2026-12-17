# Architecture Overview

One product, four shells, twenty-odd libraries. Almost every behaviour a user can
see is implemented in a `packages/*` library and merely *wired up* by the app that
renders it. Finding the owning package is the first step of nearly every task here.

## The product

A research assistant with three halves:

- **STREAM** — search across 75+ engines in 10 categories, extract the top results,
  and answer with citations back to the sentences used.
- **Tractor** — the extraction pipeline: main-content detection (Readability +
  Mercury + ~100 site adapters), YouTube transcripts, PDF → structured HTML, and
  APA citation metadata validated against a 90k-name database.
- **REASON** — a Tiptap/Plate document editor with a nested document tree, AI
  rewriting, collaborative editing and Google Docs import/export.

## Request path, end to end

```
browser / extension / desktop / VS Code
        │
        ▼
apps/qwksearch-web            Next.js on Cloudflare Workers (via vinext)
  app/api/*                   route handlers — thin
        │
        ├─► packages/search/search-web-api        query 71 engine adapters, dedupe, rank
        ├─► packages/extract/extract-webpage       URL → cited article
        │       ├─► packages/extract/extract-cite      citations: regex pass + LLM pass (APA/MLA/Chicago)
        │       ├─► packages/extract/extract-pdf       PDF → structured HTML (+ Docling OCR)
        │       ├─► packages/extract/extract-youtube   transcripts, no browser
        │       ├─► packages/search/domain-rank       source label, rank, favicon
        │       └─► packages/render/render-url-to-html | html-renderer-api   JS-rendered pages
        ├─► packages/agents/chat-agent-toolkit    agent orchestration, Mastra, MCP, memory
        │       └─► packages/agents/write-language    one call across 10+ LLM providers
        │
        ▼
  D1 (Drizzle) · KV · R2 · Better Auth
```

The UI on top of that is **not** in the app either: `packages/ui/research-agent-ui`
owns the chat window, result list, reader and uploads; `packages/ui/reason-editor`
owns the writing surface.

## Product shells (`apps/`)

| App | Stack | Owns |
| --- | --- | --- |
| `qwksearch-web` | Next.js + vinext → Cloudflare Workers, D1 via Drizzle | The deployed product: routes, `/api`, auth, DB. See [web-app.md](web-app.md). |
| `qwksearch-desktop` | SvelteKit + Tauri (`src-tauri/`) | Global hotkey (select text, press `` ` ``), tray, autostart, quick-search popup. Native behaviour is Rust-side, not `src/`. |
| `qwksearch-ext` | WXT browser extension | `entrypoints/{background,content,popup,sidepanel,offscreen}`. **Own** `pnpm-workspace.yaml` and lockfile — install inside it too. |
| `qwk-vscode-ext` | esbuild host + two Vite webviews | Host/auth/API proxy in `src/`; chat sidebar in `webview-ui/`; editor in `webview-ui-editor/`. `bun run compile` builds all three. |
| `qwk-in-lobe` | LobeHub monorepo, pnpm | The qwksearch.com engine build. A **separate workspace** — see below. |

Two packages also carry a **site**: docs and live demo as one Worker, deployed
by the same workflow as the apps.

| Site | Stack | Owns |
| --- | --- | --- |
| `packages/extract/extract-youtube/site` | Fumadocs on vinext → Cloudflare Workers, Storybook 10 | `extract-youtube`'s docs at `/docs`, the live demo at `/demo` (grid/list/admin over its library API, the floating player, `/api/transcript`), and the Storybook at `/storybook/`. Domain: youtube.js.org. |
| `packages/extract/extract-pdf/site` | Fumadocs on vinext → Cloudflare Workers | Docs for `extract-pdf` and `extract-webpage`, and one live demo at `/demo` with a PDF tab (`/api/convert`, Docling OCR follow-up), a Webpage tab (`/api/extract`) and a Citation tab (`/api/cite`, extract-cite). |

The Yjs rooms behind collaborative editing used to be an app of their own
(`collaboration-server`). They are now part of `qwksearch-web`: the Hocuspocus
process is `apps/qwksearch-web/collaboration/server.ts`, the decision it makes is
`lib/collaboration/rooms.ts`, and the two questions it asks — who is connecting,
and what they may do to a document — are answered by `/api/collaboration/session`
and `/api/collaboration/access` in the same app.

## Libraries (`packages/`)

**AI and generation** — `write-language` (multi-provider generation),
`chat-agent-toolkit` (agents, workflows, RAG, evals, MCP sessions, long-term
memory), `language-model-training` (a GPT on Tinygrad, Python, its own toolchain).

**Search and extraction** — `search-web-api`, `searxng-search-cloudflare`,
`extract-webpage`, `extract-pdf`, `extract-youtube`, `domain-rank`,
`render-url-to-html/*` (two self-hosted renderers, each its own workspace),
`html-renderer-api` (Cloudflare Worker + Durable Object keeping a browser warm).

**Clients and servers** — `qwksearch-api-client` (generated from OpenAPI),
`qwksearch-mcp-server` (search/extract/render as MCP tools over stdio),
`notebooklm-api-client` (Worker + sleeping Python container driving NotebookLM).

**UI** — `research-agent-ui`, `search-autocomplete`, `reason-editor`, `reason-editor-sidebar`,
`shadcn-app-dock`, `shadcn-settings`, `react-weather-forecast`,
`trending-news-api`, `education-playlists`, `use-voice-control`, `qwksearch-help-docs`.

**Finance** — `investing` (vendored from `ai-broker-investing-agent`): Alpaca, stock
data, Polymarket sync over D1, LangGraph debate agents, and the PredictionAgent
prediction-market core on `investing/prediction-agent` — multi-agent event analysis, Kalshi
and Polymarket data clients, cross-platform arbitrage. The code under
`src/prediction-agent/` is MIT licensed — see the package's `LICENSE-PredictionAgent-MIT`.

## `apps/qwk-in-lobe/`

A copy of the [LobeHub](https://github.com/lobehub/lobehub) monorepo adapted to run
qwksearch.com on the same Cloudflare stack (Workers + D1 + KV + R2 + Email Routing
+ Better Auth), plus the QwkSearch extract side panel and D1-backed docs.

It is a **separate pnpm workspace** with its own rules — do not assume the bun/turbo
commands above apply inside it. It carries its own `CLAUDE.md` (which delegates to
`apps/qwk-in-lobe/AGENTS.md`); read that before editing anything in there.

## A trap worth naming

This product has its own, unrelated **Skills & Memory feature** — a per-user toggle
panel in Settings. When a *user* says "add a skill" they usually mean a tool in
`chat-agent-toolkit` or an entry in that panel, **not** a file in `.cursor/skills/`.
