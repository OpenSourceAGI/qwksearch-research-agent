# QwkSearch on LobeHub (Cloudflare Workers)

This directory is a copy of the [LobeHub](https://github.com/lobehub/lobehub) monorepo used as the
**foundation of qwksearch.com**, adapted to run entirely on the same Cloudflare infrastructure the
QwkSearch Worker already uses: Workers, D1, KV, R2 and Email Routing. The original
LobeHub `packages/*`, `src/`, `apps/server`, locales and public assets live here unchanged except for
the deltas listed under [What changed](#what-changed).

It is intentionally **separate from the repo-root `packages/`** (the QwkSearch bun/turbo workspace): LobeHub is
its own pnpm workspace (`pnpm-workspace.yaml`) with ~110 internal `@lobechat/*` packages.

```
apps/qwk-in-lobe/
├── worker/                    # Cloudflare Worker entry (Hono) — LobeHub backend + QwkSearch features
│   ├── index.ts               # fetch handler; installs the per-request context
│   ├── app.ts                 # route composition
│   ├── cf/                    # bindings bridge (env, request context)
│   ├── routes/                # trpc, webapi, api, spa, qwksearch/*
│   ├── fedcm/                 # FedCM identity provider (well-known, accounts, assertion)
│   ├── qwksearch/             # D1 schema + article extraction chain
│   └── shims/                 # next/*, Node-only packages, unsupported builtins
├── src/features/QwkSearch/    # SPA features: ArticlePanel (extract side panel) and Docs (REASON editor)
├── migrations/d1/             # QwkSearch tables for D1
├── vite.worker.config.ts      # Worker bundle build
├── wrangler.jsonc             # bindings: DB (D1), KV, R2, EMAIL, ASSETS; custom build hook
├── scripts/ensureWorkerBuild.mjs  # deploy-time guard: builds the Worker if it is missing
└── scripts/buildWorkerAssets.mts
```

## QwkSearch add-ons (default) and OpenRouter

The QwkSearch add-ons sit beside LobeHub's chat engine, which they never replace, and are **on by
default**:

- **Article reader panel**: links clicked in a chat answer open beside the chat as a cleaned-up
  article with its citation, Q&A, follow-up questions, and a Questions / Outline sidebar
  (`/api/doc/article`, `/api/agent/article-*`).
- **Homepage widgets**: compact orbit hero above the composer and a Lobe-styled trending-news
  card below it (`trending-news-api` + `quantum-sphere-loading-icon`), fed by
  `/api/news/trending`.
- **Library sidebar**: starred articles accordion in the Home sidebar; opens the article panel.
- **Docs** (`/docs`, in the sidebar): QwkSearch's REASON editor with its files / favorites / recent
  sidebar, from `react-reason-editor` and `react-reason-editor-sidebar`. It loads lazily and only
  in the browser, styled by its own Tailwind sheet (`src/features/QwkSearch/Docs/reason-docs.css`).
  Notes are local-first; the editor's database-sync setting syncs them to `/api/doc/documents` (D1).
- **Web search**: with no `SEARCH_PROVIDERS` set, the web-browsing tool searches through
  QwkSearch's fan-out (`https://qwksearch.com/api/agent/search`, override with
  `QWKSEARCH_SEARCH_URL`). An explicit `SEARCH_PROVIDERS` still wins. Parallel is an
  optional extra provider (`SEARCH_PROVIDERS=parallel`, or listed alongside the
  others) and requires `PARALLEL_API_KEY`; a missing key fails the Parallel call
  instead of falling back to anonymous Parallel access.
- The Extraction and Search & Sources settings panes.

The Worker mounts the add-ons' API (`worker/routes/qwksearch`) lazily, on first use.
`FEATURE_FLAGS=-qwksearch` turns all of it off, and the app runs as plain LobeHub.

Chat works with nothing but an OpenRouter key:

```bash
OPENROUTER_API_KEY=sk-or-...                  # enables the OpenRouter provider server-side
# optional
OPENROUTER_DEFAULT_MODEL=openai/gpt-4o-mini   # default: openrouter/auto
```

When `OPENROUTER_API_KEY` is set and the operator has not set `DEFAULT_AGENT_CONFIG` or
`SYSTEM_AGENT`, new agents and the system agents (topic titles, translation, history compression, …)
default to `openrouter` / `OPENROUTER_DEFAULT_MODEL`
(`apps/server/src/globalConfig/openRouterDefaults.ts`). Explicit `DEFAULT_AGENT_CONFIG` /
`SYSTEM_AGENT` values always win, and other provider keys (`OPENAI_API_KEY`, …) keep working as in
upstream LobeHub. Users can still add their own keys under Settings → Providers.

## How it runs on Workers

| Concern | LobeHub default | On Cloudflare (this tree) |
| --- | --- | --- |
| HTTP shell | Next.js route handlers + middleware | One Hono app (`worker/app.ts`) mounting the same handlers: tRPC (lambda/tools/mobile/async), `/webapi/*`, `/api/v1` OpenAPI, agent/workflow/webhook Hono apps, `/f/:id`, SPA shells |
| Database | Postgres via Neon serverless or `pg` | Worker `lobe`: D1 (`DATABASE_DRIVER=d1`), through a Postgres-to-SQLite driver, see below. Worker `lobe-production`: Postgres from `DATABASE_URL` (Neon), or a `HYPERDRIVE` binding |
| Auth | Better Auth (Drizzle adapter) | Removed. No sign-in form: every browser is its own guest user, recorded in D1 (see below). FedCM IdP endpoints list that guest as the signed-in account |
| Email | nodemailer / Resend | New `cloudflare` provider on the `EMAIL` (Email Routing) binding; Resend still works |
| Redis | ioredis | Not reachable from Workers → `DISABLE_REDIS=1`; the `@/libs/redis` client runs on D1 instead (`src/libs/redis/d1.ts`), pub/sub and streams use in-memory fallbacks |
| OIDC provider (CLI/desktop sign-in) | `oidc-provider` (Koa) | Removed with sign-in; `/oidc/*` answers 501 |
| Static SPA | Next.js serves `/_spa` | `ASSETS` binding; the Worker injects `window.__SERVER_CONFIG__` per request (`worker/routes/spa.ts`) |
| Config | `process.env` | `nodejs_compat` mirrors vars/secrets to `process.env`; `worker/cf/globals.ts` does it eagerly for module-time reads |

### LobeHub's data on D1

LobeHub's schema is 168 Postgres tables (211 `jsonb` columns, 11 `pgvector` columns, arrays) and its
models build Postgres SQL with drizzle. Rather than rewrite the data layer, the `lobe` Worker keeps the
models as they are and runs them on D1 with a driver in `packages/database/src/core/d1`:

- `index.ts`: drizzle's `pg-proxy` driver, sending every statement to the D1 `DB` binding. D1 has
  no interactive transactions, so `db.transaction()` runs its statements one by one with no rollback.
- `translate.ts` / `expressions.ts`: rewrite each statement for SQLite on the way out (`$1` → `?1`,
  casts, `now()`, `ilike`, jsonb `||` merges, `jsonb_set`, `#>>`, `?`, `= any(...)`, ...).
- `columns.ts`: client-side column defaults (SQLite has no `DEFAULT` in a values list), booleans
  back from 0/1, Postgres arrays stored as JSON.
- `ddl.ts` + `scripts/generateD1LobeSchema.mts` (`bun run cf:d1:generate`): write
  `migrations/d1/0005_lobehub_tables.sql` from the drizzle schema. Re-run it after a schema change.
  LobeHub's `documents` table is `lobe_documents` on D1, because QwkSearch already has `documents`.

The chat path (user state, inbox agent, sending a message, saving the reply and its usage, topic and
message lists) is covered on D1 by `bun run test:d1`. The rest of the model suite also runs on D1
(`TEST_DB_DRIVER=d1`); what fails there is Postgres-only: vector similarity (RAG, memory search),
full-text search, `DISTINCT ON` / `LATERAL` queries and row-lock races. Those features error on D1.

The whole homepage chat also runs end to end on a local D1 Worker (`wrangler dev --local`, migrations
0001-0006, no Postgres): a guest types on `/`, the message goes to `/webapi/chat/openrouter` with every
tool, the reply streams back, and the topic and both messages are in D1 after a reload.

**The D1 Worker creates its own tables.** Workers Builds deploys `lobe` on push without running
`bun run cf:d1:migrate`, which left the live D1 empty (`no such table: users`, every tRPC call
UNAUTHORIZED). Every file in `migrations/d1` is idempotent, so on the first request of each isolate
the Worker applies the ones not yet recorded in `lobe_schema_migrations` (`worker/cf/d1Schema.ts`).
A new migration file must also be added to `D1_MIGRATIONS` there (a test fails otherwise).
`cf:d1:migrate` still works and is safe to run.

**`KEY_VAULTS_SECRET` on D1 is optional.** Without it LobeHub refuses to open its database and every
tRPC call answers UNAUTHORIZED. When it is unset, the D1 Worker generates one 256-bit secret, keeps it
in `lobe_instance_secrets` (migration 0006; the Worker also creates the table) and uses it for
every isolate (`worker/cf/keyVaultsSecret.ts`). A `KEY_VAULTS_SECRET` Worker secret always wins;
setting one later makes provider keys saved under the generated secret unreadable (visitors re-enter
them). The generated secret sits next to the data it encrypts, so set the Worker secret if keys must
be protected from someone who can read D1.

D1 also holds the **QwkSearch-specific tables** (`articleCache`, `articleQA`, `favorites`,
`documents`, `research_quotes`, `share_tokens`, `google_docs_sync`) and **Lobe's users**
(`lobe_users`, see below). The `lobe-production` Worker still keeps LobeHub on Postgres.

## QwkSearch features added to LobeHub

- **Article extract side panel** (`src/features/QwkSearch/ArticlePanel`): any external link clicked
  inside a chat message opens in a resizable right-hand panel instead of a new tab (modifier/middle
  clicks keep the browser default). The panel extracts the page through
  `GET /api/doc/article`, shows a citation, supports favorites (`/api/doc/favorites`), Q&A
  (`POST /api/agent/article-qa`) and follow-up questions (`POST /api/agent/article-followups`).
  Q&A/follow-ups run through LobeHub's `AiGenerationService`, so the user's own providers and key
  vaults apply. Programmatic open: `window.dispatchEvent(new CustomEvent('qwksearch:open-article', { detail: { url } }))`.
- **Docs** (`/docs`, `src/features/QwkSearch/Docs`): Markdown research documents stored in D1
  (`/api/doc/documents`), listed in the nav panel, autosaved, with write/preview modes.
- **QwkSearch search provider** (`apps/server/src/services/search/impls/qwksearch/`): a
  `SearchServiceImpl` that backs LobeHub's web-browsing tool with QwkSearch's own fan-out
  (`search-web-api`, 100+ engines) instead of a single upstream provider. Enable it with
  `SEARCH_PROVIDERS=qwksearch`; it calls `GET /api/agent/search` on the QwkSearch Worker
  (`QWKSEARCH_SEARCH_URL`, default `https://qwksearch.com/api/agent/search`, optional
  `QWKSEARCH_API_KEY`). Requested categories are normalized across three vocabularies
  (LobeHub's manifest, QwkSearch's 13-category registry, SearXNG's), fanned out one request per
  category (3 by default) and merged by URL — highest score wins, engine lists union. Everything
  the request carries is resolved by `searchSettings.ts`, layering shipped defaults under Worker
  env under the user's preferences under the tool call's own arguments; the vars are below.
- **Extraction chain** (`worker/qwksearch/extract.ts`): QwkSearch's own `extract-webpage`
  → Cloudflare Puppeteer scraper (`SCRAPER_URL`, 8s deadline) → Tavily (`TAVILY_API_KEY`) →
  LobeHub's own `@lobechat/web-crawler` (fetch + readability). The chain is routed per URL kind
  by `tiersForUrl`:
  - **Articles** run the whole chain. Tier 0 gives citation extraction — author, `author_cite`,
    `author_short`, `author_type`, date and source resolved against a 90k-name database — so the
    panel's `cite` is a real APA citation rather than `hostname (no date)`. When tier 0 fails and
    the Puppeteer scraper gets past the bot check, the rendered HTML still goes through that same
    citation extraction (`articleFromRenderedHtml`), falling back to LobeHub readability.
  - **YouTube** URLs are extracted as transcripts through `extract-youtube`, and **PDF/arXiv**
    URLs through `extract-pdf`. Both run tier 0 alone: the later tiers render HTML, which for
    these URLs is page chrome rather than the transcript or the document.
  - Search-engine result pages, malformed URLs, and video hosts with no transcript route
    (Vimeo, Dailymotion, Twitch) are still rejected up front.

  `extract-webpage` is loaded through a lazy, injectable loader (`worker/qwksearch/extractQwkSearch.ts`),
  so a missing or broken install degrades to the next tier instead of taking the Worker down.
- **Extraction settings** (`worker/qwksearch/extractSettings.ts`): the chain's knobs — transcript
  language, citation style, render backend, PDF OCR mode, which tiers run — are resolved rather
  than hard-coded, layering operator config over the shipped defaults and then per-request
  preferences over that. Every value is validated on the way in, and an unparseable one falls back
  to the layer below instead of failing the request. `GET /api/doc/article` accepts exactly two of
  them as query parameters, `cite` (`apa` | `mla` | `chicago`) and `lang` (comma-separated
  transcript languages); hosts, credentials and the OCR mode are environment-only, because a
  caller-supplied backend URL would make the endpoint an open request proxy.
- **Extraction preferences** (`worker/qwksearch/extractionPreferences.ts`,
  `GET`/`PUT`/`DELETE /api/doc/extraction-settings`): the signed-in user's half of those settings,
  stored as JSON on the D1 `extraction_settings` table and folded into every article extraction
  between the operator's environment and the request's query parameters. The API returns what the
  user set, what is actually in force, and the enums and bounds a settings pane needs — with every
  host and credential reduced to a presence flag, never a value. This is the sink the Extraction
  settings pane writes to. Reads never fail an extraction: an unreadable row falls
  back to the operator's configuration.
- **Search preferences** (`apps/server/src/services/search/impls/qwksearch/searchPreferences.ts`,
  `GET`/`PUT`/`DELETE /api/doc/search-settings`): the same thing for the search fan-out, on the D1
  `search_settings` table, with the same three-part response and the same never-fail reads. The
  signed-in user's categories, language, recency, safe-search, fan-out bound and result cap sit
  between the operator's environment and the tool call's own arguments; the endpoint and the API
  key cannot be stored here at all. The user id reaches the fan-out from the tool-execution
  context through `SearchService`, and the row is read once per tool execution rather than per
  query.
- **Settings panes** (`src/features/Settings/extraction/`, `src/features/Settings/search/`):
  `/settings/extraction` and `/settings/search`, the two forms over the preferences APIs above,
  living inside LobeHub's own settings shell rather than beside it. Both are built the same way and
  the shape is worth knowing before touching either: the `GET` response's `options` block carries
  every enum and bound, so a new category or citation style needs no UI edit; every input has an
  explicit *inherit* state and the PUT body **omits** what the user has not set, because an absent
  key is the only way to say "follow the operator's configuration"; the inputs seed from
  `overrides` and never from `effective`, so saving one field cannot silently pin the rest to
  today's server config; and the form re-renders from the response, because `PUT` validates and
  trims. Hosts and credentials appear only as read-only "configured / not configured" rows. Each
  pane's `contract.test.ts` is the drift guard — it imports the real resolver, rebuilds the exact
  document its route returns, and fails if the client's restated types fall behind.
- **The legacy settings map** (`src/features/Settings/qwksearch/legacySettingsMap.ts`): not a
  feature — a migration artifact with a test. It carries all nine sections of the old
  qwksearch.com settings surface (`packages/ui/research-agent-ui/src/settings/sections.json`) and all
  22 fields of its flat "Search Settings" list, each with what stores it today, the engine tabs
  that take it over, and what is still missing before the old surface can be deleted.
  `retirementBlockers()` returns the sections that are not covered yet — nine of nine today — so
  "may we delete it?" is answerable from code. `legacySettingsMap.contract.test.ts` reads both
  JSON schemas, the legacy components and `componentMap.ts` from disk and fails when either side
  moves, which is the difference between a map and a stale paragraph. Both files are deleted along
  with the surface they describe.
- **Branding**: `BRANDING_NAME`/`ORG_NAME` = QwkSearch, QwkSearch favicons under `public/`,
  support/social URLs point at qwksearch.com.

## Build & deploy

```bash
cd apps/qwk-in-lobe
pnpm install                       # LobeHub workspace (pnpm, not bun)

# 1. SPA bundles + static assets → dist/client
bun run build:spa                  # dist/desktop  (main app, base /_spa/)
tsx scripts/buildWorkerAssets.mts  # public/ + dist/desktop → dist/client

# 2. Worker bundle → dist/worker/index.js (single ES module, ~7.9 MB gzipped,
#    against Cloudflare's 10 MB compressed Worker limit)
bun run build:worker:server

# or all of the above:
bun run build:worker

# 2b. Check the bundle against Cloudflare's compressed-size limit before
#     spending a deploy on finding out. Warns under ~1 MB of headroom, fails
#     over the limit. `WORKER_BUDGET_MB` / `WORKER_BUDGET_WARN_MB` override.
bun run cf:budget

# 3. D1 tables (every migrations/d1 file, idempotent, safe to re-run).
#    0004 adds `lobe_users`, 0005 LobeHub's own tables (Worker `lobe` only).
#    Each Worker has its own D1 database:
bun run cf:d1:migrate              # remote `qwk-in-lobe-db` (Worker `lobe`), 0001-0005
bun run cf:d1:migrate:production   # remote `qwksearch-new` (Worker `lobe-production`)
bun run cf:d1:migrate:dev          # local wrangler dev

# 4. Deploy
bun run cf:deploy                  # top-level env -> Worker `lobe` (lobe.vtempest.workers.dev)
bun run cf:deploy:production       # `production` env -> Worker `lobe-production`
```

Both pass `--env` explicitly. `wrangler.jsonc` defines a named `production`
environment alongside the top-level one, and `wrangler deploy` with no `--env`
at all warns — *"Multiple environments are defined in the Wrangler configuration
file, but no target environment was specified"* — and then falls back to the
top-level environment. That fallback is what this tree wants, but the two
environments are not interchangeable: the top-level one deploys the Worker
`lobe` bound to the `qwksearch-sessions` KV namespace, and
`--env production` deploys a *separate* Worker, `lobe-production`,
bound to `production-qwksearch-sessions`. Passing `--env=""` for the top-level
environment says so out loud and silences the warning.

Local run: `bun run cf:dev` starts `wrangler dev --local` with `wrangler.local.jsonc` (dummy secrets,
local D1/KV, no Cloudflare account needed); run `bun run cf:d1:migrate:dev` once to create the D1
tables locally. The Worker needs `dist/client/_spa/index.html` to serve pages, so run the SPA build
first. Postgres-backed routes need a reachable `DATABASE_URL` (set it in `wrangler.local.jsonc` vars).
Verified locally: `/api/version`, `/api/health`, `/trpc/lambda/config.getGlobalConfig`,
`/api/v1` and `/api/doc/documents` (D1).

### Cloudflare Workers Builds

The build image resolves the Node version from `.nvmrc` and installs it by exact
version, so an nvm alias such as `lts/krypton` fails at `Installing nodejs
lts/krypton` before a single dependency is fetched. `apps/qwk-in-lobe/.nvmrc` pins
`24.20.0` (the current Krypton LTS release, so local nvm users stay on the same
runtime); bump it to another exact version, or override it with a `NODE_VERSION`
build variable in the project settings.

Project settings for a Workers Builds deploy of this tree:

| Setting | Value |
| --- | --- |
| Root directory | `apps/qwk-in-lobe` |
| Install command | `pnpm install --no-frozen-lockfile` |
| Build command | `pnpm run build:worker` |
| Deploy command | `pnpm exec wrangler deploy --env=""` |

Enter all four. `--env=""` on the deploy command is the top-level environment,
the one this project deploys; without it wrangler warns about the `production`
environment the config also defines and then picks the top-level one anyway (see
above). The default build command is `npm run build`, which is the Next build, not the
Worker build: it writes `.next/` and never `dist/worker/index.js`, so the deploy step that follows
has nothing to upload and fails with `The entry-point file at "dist/worker/index.js" was not
found`. A deploy left on the defaults now recovers instead of failing: `wrangler.jsonc` declares a
custom build command, `node scripts/ensureWorkerBuild.mjs`, which `wrangler deploy` runs first — it
checks for `dist/worker/index.js` and `dist/client/_spa/index.html`, and runs `build:worker` itself
(saying so in the log) when either is missing. It is a two-`stat` no-op on the recipe above, where
the build step already produced them, and `WORKER_BUILD_FALLBACK=0` turns it into a bare check that
fails rather than builds. Setting the build command is still the right fix: the fallback runs
*after* the default `npm run build` has already spent three minutes on a Next build nothing uploads.

The default build command is also how a Workers build ends at `Failed to
collect page data for /api/auth/resolve-username` — `next build` imports every route to read its
config, and importing a route that talks to Postgres used to construct the connection pool, which
throws when `KEY_VAULTS_SECRET` is unset. The pool is now built on first query
(`packages/database/src/core/db-adaptor.ts`), so neither build needs runtime secrets; `build:worker`
is still the only one whose output `wrangler deploy` uploads.

The repo root's `packageManager` (`bun@1.4.0`) and this tree's
(`pnpm@10.33.0`) are both detected and both are installed, and the build image
picks the repo root's bun unless the install command is set explicitly. Prefer
pnpm here: `pnpm-workspace.yaml` carries the `overrides` (react 19.2.4, jose,
pdfjs-dist) and the `@upstash/qstash` patch that bun does not read, so a bun
install resolves a different tree than every other consumer of this workspace.

Whichever installer runs, the `workspaces` list in `package.json` has to match
the directories actually vendored here: bun fails the install outright on a
literal entry with no directory behind it (`error: Workspace not found "e2e"`),
where pnpm skips it. The upstream `e2e` tree is not vendored, so neither the
workspace entry nor its scripts are kept.

### Required bindings / secrets

Bindings are declared in `wrangler.jsonc` (identical IDs to `apps/qwksearch-web/wrangler.jsonc` for
KV and D1). The `lobe` Worker keeps LobeHub's data in D1 (`DATABASE_DRIVER=d1`) and needs no
`DATABASE_URL`: run `bun run cf:d1:migrate`, set `OPENROUTER_API_KEY` (and optionally
`KEY_VAULTS_SECRET`, see above), and deploy. Without `OPENROUTER_API_KEY` each visitor is asked for
their own OpenRouter key before their first message. For `lobe-production`, Postgres comes from the `DATABASE_URL` secret, read by the Neon
serverless driver (`DATABASE_DRIVER=neon`). To pool through Hyperdrive instead, create a config and add the binding
with the id it prints — a placeholder id is not deployable, wrangler rejects the whole upload, so
the binding is left out until there is a real config behind it:

```bash
wrangler hyperdrive create qwksearch-lobehub-pg --connection-string="postgres://user:pass@host:5432/lobehub"
# then, in wrangler.jsonc:
#   "hyperdrive": [{ "binding": "HYPERDRIVE", "id": "<the id it prints>" }]
```

Secrets (`wrangler secret put …`):

Setting up Postgres for a Worker that uses it (`lobe-production`, or `lobe` switched back with
`DATABASE_DRIVER=neon`), from `apps/qwk-in-lobe`:

```bash
# 1. Get a Neon connection string: Neon console (or Vercel → Storage → the Neon
#    store) → Connect → pooled URL, `postgresql://…-pooler…/neondb?sslmode=require`
# 2. Store it and the other required secrets on the Worker
npx wrangler secret put DATABASE_URL --env=""       # paste the Neon URL
npx wrangler secret put KEY_VAULTS_SECRET --env=""  # paste `openssl rand -base64 32`
npx wrangler secret put OPENROUTER_API_KEY --env=""
# 3. Create the LobeHub tables (same values as the secrets above)
DATABASE_URL='postgresql://…' KEY_VAULTS_SECRET='…' DATABASE_DRIVER=neon bun run db:migrate
```

Secrets take effect immediately; no redeploy is needed.


| Secret | Purpose |
| --- | --- |
| `KEY_VAULTS_SECRET` | encrypts stored provider keys (`openssl rand -base64 32`); on D1 a generated one is used when unset |
| `DATABASE_URL` | the Postgres connection (e.g. Neon URL, `DATABASE_DRIVER=neon`); not used with `DATABASE_DRIVER=d1`, optional when a `HYPERDRIVE` binding is bound |
| `S3_*` | uploads — point at the `qwksearch-uploads` R2 bucket via its S3 API |
| `TAVILY_API_KEY`, `SCRAPER_API_KEY` | article extraction fallbacks |
| `PARALLEL_API_KEY` | optional — Parallel Search (`SEARCH_PROVIDERS` includes `parallel`) and Parallel Extract (`CRAWLER_IMPLS` includes `parallel`). Store with `wrangler secret put PARALLEL_API_KEY`. Missing key fails the Parallel call. Optional `PARALLEL_SEARCH_MODE` (`turbo` / `fast` / `basic` / `advanced`, default `fast`) |
| `COMPOSIO_API_KEY` | optional — enables Composio-connected skills (`enableComposio`). Without it, Composio TRPC routes soft-fail (`PRECONDITION_FAILED` / empty plugin list) instead of 500. Optional `COMPOSIO_AUTH_CONFIG_IDS` JSON map pins auth configs per toolkit |
| provider keys (`OPENAI_API_KEY`, …) | server-side model providers, same as LobeHub |
| `QSTASH_TOKEN`, `QSTASH_*_SIGNING_KEY` | LobeHub workflows (Upstash QStash) |

Plain vars (`APP_URL`, `DATABASE_DRIVER`, `DISABLE_REDIS`, `EMAIL_SERVICE_PROVIDER`, `SMTP_FROM`,
`SCRAPER_URL`, `SEARCH_PROVIDERS`, `QWKSEARCH_SEARCH_URL`) are in `wrangler.jsonc`; `keep_vars` keeps dashboard-entered vars across deploys.

Extraction is tuned by an optional group of vars, all defaulted (`worker/qwksearch/extractSettings.ts`):

| Var | Default | Meaning |
| --- | --- | --- |
| `QWKSEARCH_CITATION_STYLE` | `apa` | `apa`, `mla` or `chicago` |
| `QWKSEARCH_EXTRACT_LANGUAGES` | `en` | preferred YouTube transcript languages, most-preferred first (max 5) |
| `QWKSEARCH_EXTRACT_TIMEOUT` | `10` | `extract-webpage` request timeout, seconds (1–60) |
| `QWKSEARCH_EXTRACT_TIERS` | all four | which tiers may run, in order: `qwksearch,scraper,tavily,crawler` |
| `QWKSEARCH_SCRAPER_DEADLINE_MS` | `8000` | Puppeteer render budget (1000–30000) |
| `PDF_PROCESSOR` | `frontend` | `extract-pdf` OCR mode: `frontend` (none), `hybrid`, `docling` |
| `PDF_PROCESSOR_URL` | — | remote docling-compatible processor for `hybrid`/`docling` |
| `QWKSEARCH_EXTRACT_PROXY` | — | outbound proxy for the extractor's own fetches |
| `QWKSEARCH_EXTRACT_THIRD_PARTY_BACKUP` | `false` | let the extractor fall back to a third-party reader |

Search is tuned by the same kind of group, also all defaulted
(`apps/server/src/services/search/impls/qwksearch/searchSettings.ts`):

| Var | Default | Meaning |
| --- | --- | --- |
| `QWKSEARCH_SEARCH_CATEGORIES` | `general` | categories searched when the tool call names none |
| `QWKSEARCH_SEARCH_MAX_CATEGORIES` | `3` | most categories fanned out per query (1–10) |
| `QWKSEARCH_SEARCH_LANGUAGE` | `en-US` | BCP-47 tag sent as `lang` |
| `QWKSEARCH_SEARCH_TIME_RANGE` | — | default recency when the call names none: `day`, `week`, `month`, `year` |
| `QWKSEARCH_SEARCH_SAFE` | `false` | ask the engines to filter adult content |
| `QWKSEARCH_SEARCH_PUBLIC_INSTANCES` | `false` | let the fan-out fall back to public SearXNG instances |
| `QWKSEARCH_SEARCH_RESULT_LIMIT` | — | keep at most this many merged results (1–200) |

Every row above is the operator's default. A signed-in user can override all seven through
`/api/doc/search-settings`; `QWKSEARCH_SEARCH_URL` and `QWKSEARCH_API_KEY` are environment-only,
since a user-supplied backend would leak the configured bearer token to a host of their choosing.

Run
LobeHub's Postgres migrations once against the database: `bun run db:migrate` with `DATABASE_URL` set.

## Tests

```bash
# Everything QwkSearch added to the engine, in one command -- 595 tests in 41
# files, about a minute. This is what CI runs (.github/workflows/lobehub-engine.yml),
# and the path list lives in the script so the workflow and the docs cannot drift.
bun run test:qwksearch

# Types for every QwkSearch-owned file -- worker/, src/features/QwkSearch/ and
# the two settings panes with the controls they share. The repo-wide
# `bun run type-check` covers them in principle but OOMs at ~13.8 GB RSS; this
# one takes about a minute and reports clean. Also in CI.
bun run type-check:qwksearch

# The same script narrowed to the Worker, for iterating on worker/.
bun run type-check:worker
```

The individual recipes below are the same paths split up, for iterating on one
seam:

```bash
# Worker + Cloudflare adapters + QwkSearch UI (root vitest config)
bunx vitest run worker src/features/QwkSearch apps/server/src/modules/LocalUser \
  scripts/ensureWorkerBuild.test.ts \
  apps/server/src/services/email/impls/cloudflare apps/server/src/services/search/impls/qwksearch

# the two settings panes, including their contract drift guards
bunx vitest run src/features/Settings/extraction src/features/Settings/search

# routes/nav registration touched by /docs
bunx vitest run src/spa/router/desktopRouter.sync.test.tsx src/features/NavPanel/routeKey.test.ts

# database bridge
cd packages/database && bunx vitest run src/core/cloudflare.test.ts src/core/db-adaptor.test.ts
```

Coverage includes SPA locale/device/route resolution, the extraction fallback chain, the article and
docs stores, chat-link interception, KV secondary storage, the Cloudflare email provider, the
Hyperdrive bridge, rendered-component tests for the article panel and the docs editor, and both
settings panes end to end — client, form state, rendered form, and a contract test per pane that
rebuilds its route's response from the real resolver. The deploy-time build guard
(`scripts/ensureWorkerBuild.test.ts`) runs the real script against a stub `build:worker`, so the
cases that matter for a deploy — no outputs, half the outputs, a failing build, a green build that
writes nothing — are checked without spending a Worker build.

## FedCM identity provider

This Worker can act as a FedCM identity provider so other sites, and this site
itself, can show Chrome's native account chooser for the browser's QwkSearch
session.

There is still no password sign-in. The signed-in account is the same guest
user the rest of the Worker already uses (`lobe_uid`, or `qwk-local-user` when
`LOBE_SHARED_USER=1`). The visitor cookie stays `SameSite=Lax`. FedCM requests
are credentialed and cross-site, so the Worker also sets `lobe_fedcm` with
`SameSite=None; Secure; HttpOnly`. That cookie carries the same user id.

Public URLs are built from `APP_URL` (production: `https://qwksearch.com` in
`wrangler.jsonc`). Do not hardcode another host. Chrome requires a secure
context: HTTPS, or `http://localhost` for local wrangler.

### Endpoints

| Path | Role |
| --- | --- |
| `/.well-known/web-identity` | `{ "provider_urls": ["<APP_URL>/fedcm.json"], "accounts_endpoint", "login_url" }` |
| `/fedcm.json` | `accounts_endpoint`, `id_assertion_endpoint`, `login_url`, `client_metadata_endpoint`, `disconnect_endpoint`, `branding` |
| `GET /fedcm/accounts` | Credentialed account list (`id`, `name`, `email`, `picture`) |
| `POST /fedcm/assertion` | Checks `Origin` against the client's registered origins; returns `{ "token": "<authorization code>" }` |
| `POST /fedcm/token` | RP backend exchanges the code + nonce for the user |
| `GET /fedcm/client-metadata` | RP privacy policy and terms URLs |
| `POST /fedcm/disconnect` | Revokes the RP grant |
| `GET /fedcm/login` | `login_url` |
| `GET /fedcm/logout` | Clears `lobe_fedcm` and sends `Set-Login: logged-out` |
| `GET /fedcm/rp.js` | Relying-party SDK wrapping `navigator.credentials.get()` |
| `GET /fedcm/rp-demo` | Same-origin Chrome demo |

Responses that establish a session send `Set-Login: logged-in`. The next page
view after logout mints a new FedCM cookie, because visiting this app always
creates a guest session.

Relying parties:

```bash
# Public registry (no secrets). Origins must match the RP's Origin header.
FEDCM_RP_CLIENTS='[{"client_id":"partner-app","origins":["https://partner.example"],"privacy_policy_url":"https://partner.example/privacy","terms_of_service_url":"https://partner.example/terms"}]'

# Optional confidential clients. Store with wrangler secret put.
FEDCM_RP_CLIENT_SECRETS='{"partner-app":"<secret>"}'

# First-party client id for this origin. Default: qwksearch
FEDCM_FIRST_PARTY_CLIENT_ID=qwksearch
```

The first-party client is always registered for the `APP_URL` origin.

RP browser:

```html
<script src="https://qwksearch.com/fedcm/rp.js"></script>
<script>
  const nonce = QwkSearchFedCM.createNonce();
  const { token } = await QwkSearchFedCM.signIn({
    configURL: 'https://qwksearch.com/fedcm.json',
    clientId: 'partner-app',
    nonce,
  });
  // POST token + nonce to your backend
</script>
```

RP backend: copy `worker/fedcm/rp-backend.ts` (`redeemFedcmCode`). It checks
the nonce, exchanges the code at `/fedcm/token`, and returns the user.

### Chrome testing

1. Deploy or run wrangler with HTTPS/`localhost` and `APP_URL` set to that origin.
2. Open the IdP origin once so the Worker can set `lobe_fedcm` and `Set-Login: logged-in`.
3. Register the RP origin in `FEDCM_RP_CLIENTS` (or use the first-party client).
4. Open `/fedcm/rp-demo` on the IdP origin, or load the SDK on the RP.
5. Chrome shows the account chooser. After Continue, the demo exchanges the code at `/fedcm/token`.
6. `chrome://flags/#fedcm-without-well-known-enforcement` helps when the registrable domain cannot serve `/.well-known/web-identity` (for example a `*.workers.dev` preview). Production `APP_URL` is `https://qwksearch.com`, so the well-known file is on that registrable domain.
7. Unit tests: `cd apps/qwk-in-lobe && pnpm exec vitest run worker/fedcm`.

## What changed vs. upstream LobeHub

- `packages/database/src/core/web-server.ts`: Hyperdrive branch (`resolveHyperdriveConnectionString`).
- `packages/database/src/core/db-adaptor.ts`: `serverDB` is a lazy proxy instead of a
  `getDBInstance()` call evaluated at module scope, so importing a module cannot build a
  connection pool. It resolves on first property access, to the one instance `getServerDB()`
  caches. Upstream's eager export fails any `next build` that runs without `KEY_VAULTS_SECRET`,
  while it is merely collecting a route's page data.
- No sign-in form: Better Auth, the OIDC provider, the auth SPA and every sign-in / sign-up page
  are removed. On the Worker every browser is its own **guest user** (`worker/users`): the first
  request without a `lobe_uid` cookie (normally the page view) mints a random
  `guest_<32 hex>` id into an HttpOnly cookie, the user is recorded in the D1 `lobe_users` table
  (migration `0004`) and mirrored into the Postgres `users` table on first backend use. tRPC,
  `/webapi/*`, `/api/v1` and the Worker's QwkSearch routes all go through
  `getLocalUserId()` (`apps/server/src/modules/LocalUser`), which asks the Worker's request-user
  resolver for that id, so chats, agents and provider keys (including a guest's OpenRouter key)
  belong to that browser alone. Off the Worker (Node dev, desktop, tests), or with the Worker
  variable `LOBE_SHARED_USER=1`, every request runs as the one shared local user
  `qwk-local-user` instead; data written before per-visitor users existed belongs to that user.
  A user whose Postgres row can't be made (`DATABASE_URL` / `KEY_VAULTS_SECRET` unset, migrations
  not applied) gets UNAUTHORIZED from every protected tRPC procedure; the Worker logs the reason
  once per isolate as `[lambda-context] could not load the request's user`. API keys still authenticate as their owner, and an invalid API key or bearer token is still
  rejected. The old auth URLs (`/signin`, `/signup`, `/oauth/*`, …) redirect to their same-origin
  `callbackUrl`, else `/`. The Better Auth tables stay in the database schema so no migration is
  needed. FedCM identity-provider support is documented in [FedCM identity provider](#fedcm-identity-provider).
- `apps/server/src/services/email/*`: `cloudflare` provider (Email Routing binding), default on Workers.
- `apps/server/src/services/search/impls/`: new `qwksearch` provider (`SearchImplType.QwkSearch`),
  plus its settings resolver and D1-backed user preferences. Upstream edits there and around it
  are all one-liners carrying the caller's user id to the provider, so the signed-in user's search
  preferences apply: the factory switch and enum (`impls/index.ts`, which also gains a
  `SearchImplOptions` argument), the `SearchService` constructor
  (`services/search/index.ts`), the runtime that builds it
  (`services/toolExecution/serverRuntimes/webBrowsing.ts`), and five assertions on the factory's
  arity in `services/search/index.test.ts`.
- `worker/qwksearch/schema.ts`: re-exports the `search_settings` table from the search impl rather
  than declaring it, because the impl reads it too and the dependency runs worker → `@/server/*`
  and never back. See §F5b of the integrations reference.
- `packages/builtin-tool-web-browsing/`: new `src/searchCategories.ts`; `manifest.ts` swaps the
  hard-coded `searchCategories` enum for `resolveSearchCategories()` (import + expression) and
  `src/index.ts` gains one export line. No upstream file there changed for the search settings
  layer — only a doc comment in `searchCategories.ts`, which is a QwkSearch-added file.
- Settings-tab registration for the two QwkSearch panes — five points, no logic, and the same five
  for each: the `SettingsTabs.Extraction` / `SettingsTabs.Search` enum members
  (`src/store/global/initialState.ts`), an entry in `src/features/Settings/features/componentMap.ts`
  and `componentMap.desktop.ts` (kept in step by `componentMap.sync.test.ts`), the sidebar items in
  `src/features/Settings/hooks/useCategory.tsx`, and the compact-header title map in
  `src/features/Settings/features/SettingsContent.tsx`. No route file: `/settings/:tab` already
  dispatches by enum value.
- `src/features/Settings/qwksearch/`: new, and entirely QwkSearch's — the controls both panes
  share (an ordered drag-sortable list for `tiers`/`categories`, and BCP-47 language fields for
  `languages`/`language`). No upstream file changed for it; the two panes are QwkSearch-added
  files and import it through the barrel. See §F5d of the integrations reference, which also
  records why the language fields use base-ui's `AutoComplete` and not a tags `Select`.
  `legacySettingsMap.ts` and its contract test live in the same directory and change no upstream
  file either — they only *read* `componentMap.ts` as text, which is the point: the guard notices
  when upstream renames or drops a pane the migration was counting on (§F5e).
- `packages/openapi/src/app.ts`: the Scalar reference is served at the API root, `/api/v1`,
  rather than a level down at `/api/v1/docs`, which now answers a 308 to it — the SDK README
  published to npm links to the old address and cannot be edited. `src/app.test.ts` covers both
  halves plus `/health`, proving the root route does not shadow what is mounted under it; it
  probes the real app through `scripts/probe-reference-routes.ts` in a `bun` subprocess, the
  same shape `generate-openapi.test.ts` uses, because importing the app needs the root
  tsconfig's `paths`. `SPEC_EXEMPT` in `scripts/generate-openapi.ts` carries the routes that
  are deliberately outside the described surface: those documentation routes, and the two
  hetero-model relays that speak the upstream provider's protocol rather than this API's.
- `packages/env/src/email.ts`: accepts `EMAIL_SERVICE_PROVIDER=cloudflare`.
- `packages/business/const/src/branding.ts`, `packages/const/src/url.ts`: QwkSearch branding.
- `packages/locales/src/default/{electron,qwksearch}.ts` + `locales/{en-US,zh-CN}`: new keys.
- `src/routes/(main)/_layout/index.tsx`: mounts the article panel; `src/spa/router/desktopRouter.shared.tsx`
  and `src/features/NavPanel/routeKey.ts`: `/docs` route + nav key.
- `packages/file-loaders`, `packages/eval-dataset-parser`: `xlsx` pinned to the npm registry build
  (the SheetJS CDN tarball is not reachable from the build environment).
- `package.json`: `build:worker*`, `cf:*` scripts; `wrangler`/`@cloudflare/workers-types` dev deps;
  `worker/cf/globals.ts` registered in `sideEffects`; `extract-webpage` dependency (tier 0 of the
  extraction chain); `type-check:worker`, `type-check:qwksearch`; `test:qwksearch` — one script
  running every path the recipes above list separately, so the workflow, this README and §6 of the
  integrations reference have a single source of truth for what "the integration's tests" means.
- `.github/workflows/lobehub-engine.yml` (outside this directory, and the only CI job that installs
  this workspace at all — every other workflow installs with bun at the repo root, where
  `apps/qwk-in-lobe` is not in `workspaces`). Path-filtered to `apps/qwk-in-lobe/**`; runs
  `type-check:qwksearch` and `test:qwksearch` on an `--ignore-scripts` pnpm install. It does **not**
  run `cf:budget`: that needs `build:worker`, which needs a full install
  (`build:worker:server` dies at `[UNLOADABLE_DEPENDENCY] @napi-rs/canvas` otherwise) and 8 GB of
  heap. Note that `pnpm/action-setup` has to be pointed at *this* `package.json` for the pinned
  pnpm, since the repo root pins bun, and that `lockfile: false` here means there is no lockfile to
  cache on or install `--frozen` against.
- `tsconfig.worker.json`, `tsconfig.qwksearch.json` + `scripts/typeCheckScoped.mts`: new, all three
  QwkSearch's. They type-check the QwkSearch code on its own — `worker/` for the first config,
  plus `src/features/QwkSearch/` and the three settings directories for the second — counting and
  ignoring the ~500 pre-existing errors in the upstream files those imports pull in, so only
  QwkSearch paths decide the exit code. One script, the prefixes as arguments. It exists because
  the repo-wide `bun run type-check` OOMs at ~13.8 GB RSS and until the workflow above no CI job
  installed this workspace at all — so nothing had ever checked those files, and an unreachable
  extraction chain calling two identifiers that exist nowhere in the repo lived in
  `worker/qwksearch/extract.ts` until it was deleted. `tsconfig.worker.json` is also the only place
  that pulls in `@cloudflare/workers-types`, without which `D1Database`, `KVNamespace`,
  `Hyperdrive`, `R2Bucket`, `Fetcher` and `ExecutionContext` resolve to nothing. No upstream file
  is edited: `tsconfig.json` is extended, not changed.
- `scripts/ensureWorkerBuild.mjs` + the `build` command in `wrangler.jsonc`: new, QwkSearch's. Every
  `wrangler deploy` checks for `dist/worker/index.js` and `dist/client/_spa/index.html` first and
  runs `build:worker` when they are missing, so a Workers Builds project left on the default
  `npm run build` deploys instead of failing on a missing entry point. Plain `.mjs` run by `node`
  rather than a `.mts` run by `tsx` like the rest of `scripts/`: it is the first thing a deploy
  runs, so it assumes nothing but node.
- `wrangler.jsonc`: no `hyperdrive` binding. It carried a `REPLACE_WITH_HYPERDRIVE_ID` placeholder
  in both environments, which wrangler rejects — an id that resolves to no config fails the whole
  upload, so neither environment could deploy as written. `DATABASE_DRIVER=neon` and the
  `DATABASE_URL` secret are the configured path anyway, and `HYPERDRIVE` is optional at runtime
  (`web-server.ts` falls back when the binding is absent). The README says how to add it back.
- `vite.worker.config.ts`: `linkedom` is no longer aliased to a shim. It is pure JS and runs on
  workerd, and `extract-webpage` parses every page with it; LobeHub only reached it from the
  dev-server template rewriter, which is why it used to be stubbed. `worker/shims/linkedom.ts`
  is deleted. Cost: the Worker bundle goes from 7.39 MB to 7.93 MB gzipped against Cloudflare's
  10 MB limit (linkedom, plus the grammars `extract-webpage` uses to highlight code blocks, now highlight.js core instead of Prism).

Everything under `worker/`, `src/features/QwkSearch/`, `src/features/Settings/extraction/` and
`src/features/Settings/search/` is new.

## Known gaps

- **No accounts**: there is one shared local user, so anyone who can reach the deployment sees the
  same workspace. Put the Worker behind Cloudflare Access if it must be private.
- **Redis on Workers is D1, not Upstash.** `ioredis` cannot open a TCP socket on a Worker, so
  `src/libs/redis` falls back to a Redis-compatible store on the `DB` D1 binding
  (`src/libs/redis/d1.ts`, tables from `migrations/d1/0007_kv_store.sql`). It backs everything
  that goes through `initializeRedis` / `initializeRedisWithPrefix`: presigned-URL and AI
  generation caches, generation latency stats, runtime config and workflow run guards, shared
  across isolates. Set `DISABLE_D1_REDIS=1` to go back to in-memory fallbacks. Features that need
  Redis pub/sub, streams or Lua (agent runtime stream fan-out, edit locks, the task result bridge,
  onboarding progress) still need a real `REDIS_URL` and run on in-memory fallbacks on Workers.
- **Mobile SPA**: `build:spa:mobile` output is served when present (`dist/client/_spa-mobile`);
  otherwise mobile visitors get the desktop bundle.
- **SEO strings** in the HTML shell are English-only on Workers (`worker/shims/serverTranslation.ts`);
  the SPA itself is fully localized.
- **Sharp / native image processing** is unavailable; avatar processing falls back to the original image.
- The REASON editor (the repo-root `packages/ui/reason-editor`) is not embedded; Docs uses LobeHub's Markdown
  renderer with a plain editor. The D1 `documents` table and API are shared, so the REASON UI can
  be mounted on the same data later.
