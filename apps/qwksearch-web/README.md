# `qwksearch-web`

[![Coverage](https://codecov.io/gh/OpenSourceAGI/qwksearch-research-agent/graph/badge.svg?component=app-qwksearch-web)](https://codecov.io/gh/OpenSourceAGI/qwksearch-research-agent)

The deployed application: [qwksearch.com](https://qwksearch.com). The chat and
search UI, the public `/api`, the docs site, the D1 schema, and the Worker that
serves all of it.

This is the shell the `packages/*` libraries are mounted into — almost no
behaviour lives here. Search engines, extraction, the editor and the agent
toolkit are all in packages; find the owning package before editing anything
in `app/`.

## What it does

| Area | Route | What you get |
| --- | --- | --- |
| Research chat | `/`, `/c/[id]` | The agent loop from `packages/agents/chat-agent-toolkit`, over 75+ engines via `packages/search/search-web-api`, rendered by `packages/ui/research-agent-ui`. |
| Document editor | `/workspace` | REASON — `packages/ui/reason-editor` and its sidebar, with optional live collaboration against [`collaboration/`](collaboration/). |
| Library | `/library` | Saved documents, uploads and extractions, backed by D1 and R2. |
| Extraction | `/api/doc`, `/api/scraper` | URL, PDF and YouTube extraction from `packages/extract-*`. |
| Search API | `/api/search` | The dedupe-and-rank pipeline, described by `/api/openapi`. |
| API playground | `/play/search`, `/play/extract` | QwkSearch Search + Extract playgrounds (Human \| Machine). `POST /api/play/search` → `/api/agent/search`; `POST /api/play/extract` → `/api/doc/article`. Agent index at `/llms.txt`. |
| News | `/news` | The trending-news widget, served by `/api/news/trending` so keys stay server-side. |
| Docs | `/docs` | Fumadocs over `packages/platform/qwksearch-help-docs`. |
| Blog | `/blog` | Fumadocs list and tags. Regular posts use the announcement layout; `/blog/qwk-citecomp-deep-research` keeps the paper-release layout. |
| Accounts | `/login`, `/settings` | better-auth — Google, Discord and LinkedIn OAuth, plus email via Resend. |
| Admin | `/admin` | Gated on `ADMIN_EMAILS`; nobody is an admin when it is unset. |
| Marketing | `/features`, `/enterprise` | Static pages. |
| Legal | `/terms`, `/privacy` | Terms of Service and Privacy Policy, from `packages/platform/legal-terms-privacy-policy`. `/legal/privacy` (the old combined page) redirects to `/privacy`. |

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js App Router, built by [vinext](https://github.com/cloudflare/vinext) (Vite) rather than `next build` |
| Runtime | Cloudflare Workers (`workerd`) |
| Database | Cloudflare D1 via Drizzle ORM, with the [D1 Sessions API](https://developers.cloudflare.com/d1/best-practices/read-replication/) for read replication |
| Storage | R2 (`qwksearch-uploads`) for uploads, KV for caching, Images for transforms |
| Auth | [better-auth](https://better-auth.com) |
| Email | Cloudflare Email Workers (`EMAIL` binding) |
| Tests | Vitest |

## Quick start

From the repository root:

```bash
bun install                      # never npm or yarn
cp apps/qwksearch-web/.env.example apps/qwksearch-web/.env
bun run dev                      # http://localhost:3000
```

`BETTER_AUTH_SECRET` is the only variable worth setting before your first run —
generate one with `openssl rand -base64 32`. Everything else is optional and
disables exactly one feature when missing.

For a local D1 instead of the SQLite fallback:

```bash
cd apps/qwksearch-web
bun run db:migrate:local         # applies drizzle/ to the Miniflare D1
bun run dev:cf                   # vinext build + wrangler dev --local
```

## Environment variables

Local values go in `apps/qwksearch-web/.env`; the annotated template is
[`.env.example`](./.env.example). Deployed values go behind
`wrangler secret put <NAME>` — this app's `wrangler.jsonc` deliberately defines
no `vars`, and sets `keep_vars: true` so that plaintext variables entered in the
Cloudflare dashboard survive each deploy.

### App URLs

| Variable | Enables | Where to get it |
| --- | --- | --- |
| `NEXT_PUBLIC_BASE_URL` | Absolute links, OAuth callbacks, OG images. | Your own origin — `http://localhost:3000` in development. |
| `NEXT_PUBLIC_HOCUSPOCUS_URL` | Live collaborative editing in the workspace. Unset, the editor is single-player. | The URL of your [collaboration server](collaboration/) deployment — it ships with this app. |
| `QWKSEARCH_API_URL` | Read by the collaboration server, not the Worker: the origin it verifies tokens and document access against. | This app's own origin. |
| `REASON_COLLAB_SECRET` | Lets `/api/collaboration/access` answer the collaboration server, and only it. Unset, that route refuses to answer in production. | A random string, set here *and* on the collaboration server. |

### Auth

| Variable | Enables | Where to get it |
| --- | --- | --- |
| `BETTER_AUTH_SECRET` | Session signing **and** "Sign in with QwkSearch" code HMAC. Without it nobody stays signed in and `/connect` cannot issue codes. | Generate one: `openssl rand -base64 32`. See [better-auth installation](https://www.better-auth.com/docs/installation). |
| `BETTER_AUTH_TRUSTED_ORIGINS` | Extra comma-separated origins allowed to make authenticated requests. Also added to the dynamic OAuth `baseURL` host allowlist. The apex domain, its subdomains and `localhost` are trusted already. | Your own preview or custom-domain hosts. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | "Sign in with Google". Authorize redirect URI `{origin}/api/auth/callback/google` for every host you serve (apex, `beta.`, localhost). | [Google Cloud Console](https://console.cloud.google.com/apis/credentials) → APIs & Services → Credentials → Create Credentials → OAuth client ID. |
| `AUTH_DISCORD_ID` / `AUTH_DISCORD_SECRET` | "Sign in with Discord". Redirect: `{origin}/api/auth/callback/discord`. | [discord.com/developers/applications](https://discord.com/developers/applications) → your app → OAuth2 → General Information. |
| `AUTH_LINKEDIN_ID` / `AUTH_LINKEDIN_SECRET` | "Sign in with LinkedIn". Redirect: `{origin}/api/auth/callback/linkedin`. | [linkedin.com/developers](https://www.linkedin.com/developers/) → your app → Auth. |
| `AUTH_RESEND_KEY` | Magic-link email via [Resend](https://resend.com/api-keys) when the Cloudflare `EMAIL` binding is unavailable (local Node, or binding misconfigured). Production prefers the `EMAIL` binding in `wrangler.jsonc`. | [resend.com/api-keys](https://resend.com/api-keys) |
| `QWKSEARCH_CONNECT_ORIGINS` | Extra partner origins allowed as `redirect_uri` for "Sign in with QwkSearch" (`/connect`). Defaults already include debate-ai.com, ebate.app, autoinvestment.broker, and localhost. | Comma-separated origins, e.g. `https://partner.example`. |
| `QWKSEARCH_CONNECT_SECRET` | Optional HMAC secret for connect authorization codes. Falls back to `BETTER_AUTH_SECRET`. | Same as `BETTER_AUTH_SECRET` unless you want them separated. |
| `ADMIN_EMAILS` (legacy `ADMIN_EMAIL` is merged in) | `/admin` and the admin API routes, for the comma-separated addresses listed. Unset, nobody has admin access. | Your own addresses. |

### Billing

Upgrades go through the Stripe Payment Links in `SubscriptionPlans` (`lib/config/site.ts`): **Pro** ($5/month) and **Team** ($99/month), both with a 7-day free trial. The Plan card in Settings → Account opens the link with the user's ID as `client_reference_id`. The [better-auth Stripe plugin](https://www.better-auth.com/docs/plugins/stripe) then ties the payment to the account from its webhook and records it in the `subscription` table (migration `0011_add_stripe_subscriptions`). Without the two secrets below, the upgrade buttons still open checkout but nothing is recorded.

| Variable | Enables | Where to get it |
| --- | --- | --- |
| `STRIPE_SECRET_KEY` | The Stripe plugin: subscription tracking and the "Manage billing" portal. | [dashboard.stripe.com/apikeys](https://dashboard.stripe.com/apikeys) |
| `STRIPE_WEBHOOK_SECRET` | Verifying Stripe webhooks. Point the endpoint at `https://<your host>/api/auth/stripe/webhook` with `checkout.session.completed` and `customer.subscription.created`/`updated`/`deleted`. | [dashboard.stripe.com/webhooks](https://dashboard.stripe.com/webhooks) → the endpoint's signing secret. |
| `STRIPE_PRICE_ID_PRO` / `STRIPE_PRICE_ID_TEAM` | Optional. Matches subscriptions to plans by price ID. Unset, they are matched by monthly amount. | The price on each product in the Stripe dashboard. |

### Analytics (Amplitude)

| Variable | Enables | Where to get it |
| --- | --- | --- |
| `NEXT_PUBLIC_AMPLITUDE_API_KEY` | Browser analytics: autocapture, Session Replay and the `Viewed Home Page` / `User Identified` events. **Build-time:** it is inlined into the client bundle, so set it where `bun run build` runs (CI: a repository variable of the same name — see `.github/workflows/cloudflare-workers-deploy.yml`). Unset, analytics stays off and the console says so. | Amplitude → Settings → Projects → your project → API Key. The key is public and ingestion-scoped. |
| `NEXT_PUBLIC_AMPLITUDE_REPLAY_SAMPLE_RATE` | Optional. Share of sessions Session Replay records, 0–1; defaults to `0.1`. | Your own choice. |
| `AMPLITUDE_AI_API_KEY` | Server-side Agent Analytics for `POST /api/agent/chat`: session, user message, AI response (model, latency, tokens), tool calls and errors, sent over `fetch` from the Worker. Metadata only — message text is never sent. Unset, it is off and chat is unaffected. Set it as a Worker secret. | The same Amplitude project API key. |

### Model and search providers

At least one model provider is needed for the agent to answer.

| Variable | Enables | Where to get it |
| --- | --- | --- |
| `OPENROUTER_API_KEY` | Most models, through one gateway. | [openrouter.ai/keys](https://openrouter.ai/keys) |
| `ANY_API_KEY` | AnyAPI models. Its free plan gives 100,000 tokens/day with no card. | [anyapi.ai/pricing](https://anyapi.ai/pricing) |
| `DEEPSEEK_API_KEY` | DeepSeek models. | [platform.deepseek.com](https://platform.deepseek.com/api_keys) |
| `NVIDIA_API_KEY` | Models on the NVIDIA API catalog. | [build.nvidia.com](https://build.nvidia.com) |
| `OOMOL_API_KEY` | OOMOL models. | Your OOMOL account dashboard. |
| `TAVILY_API_KEY` | Tavily as a search backend. The other engines in `packages/search/search-web-api` need no key. | [app.tavily.com](https://app.tavily.com/) · [docs](https://docs.tavily.com/documentation/quickstart) |
| `OCTEN_API_KEY` | Octen web search/extract engine (`octen` in search-web-api). Users can override in **Settings → Search**. | [octen.ai/platform/api-keys](https://octen.ai/platform/api-keys) · [docs](https://docs.octen.ai/overview/quickstart) |
| `THE_NEWS_API_KEY` | The homepage trending-news widget. Without it the widget does not render; nothing else changes. | [thenewsapi.com](https://www.thenewsapi.com/) |

### Extraction and storage

| Variable | Enables | Where to get it |
| --- | --- | --- |
| `SCRAPER_URL` / `SCRAPER_API_KEY` | Points extraction at a self-hosted scraper Worker instead of the default. Both optional. | Your own deployment of `packages/render/render-url-to-html`. |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | Uploads over R2's S3-compatible API, used only when the native `R2` binding is unavailable (that is, outside Workers). On Workers the binding handles it and none of these are needed. | [Cloudflare dashboard](https://dash.cloudflare.com) → R2 → **Manage R2 API Tokens** (Object Read & Write); the account ID is in any zone's sidebar. |
| `R2_UPLOADS_BUCKET` | A bucket other than `qwksearch-uploads`. | The name you created. |
| `DATABASE_URL` | A libSQL/SQLite file outside Workers. Defaults to `file:./data/qwksearch.db`. On Workers the `DB` binding is used instead. | — |

### D1 read replication

| Variable | Enables | Where to get it |
| --- | --- | --- |
| `D1_SESSION_MODE` | Overrides the per-request replication choice: `auto` (default), `primary`, `unconstrained`, or `off` as a rollback switch. It is a plain Worker variable so it can be flipped in the dashboard without a redeploy. | Your own choice — see [`lib/database/d1-session.ts`](./lib/database/d1-session.ts). |
| `D1_SESSION_DEBUG` | Logs the bookmark and replica decision per request. | — |

### Bot gate — Cloudflare Turnstile

Optional. With both keys unset the gate never runs. Set both to challenge a
desktop browser's first HTML page view; phones, crawlers, `/api/*`, assets and
RSC fetches are never challenged.

| Variable | Enables | Where to get it |
| --- | --- | --- |
| `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | The gate. | [Cloudflare dashboard](https://dash.cloudflare.com) → Turnstile → Add widget (Managed). |
| `TURNSTILE_ENABLED` | `"false"` switches it off while keeping the keys. | — |
| `TURNSTILE_TTL_SECONDS` | How long one pass lasts. Default 604800 (7 days), clamped to 5 minutes – 30 days. | — |
| `TURNSTILE_COOKIE_DOMAIN` | Shares one pass across subdomains, e.g. `.qwksearch.com`. | — |

## Embedding in an iframe

Any site may frame the app (`frame-ancestors *` in
[`next.config.mjs`](./next.config.mjs)). The homepage and `/features` end with
a marketing close: the "Enterprise & white-label" sign-up form and the
QwkSearch footer (Product, On this page, Community and Legal links). An
embedding site can leave both out by adding `footer=0` to the iframe URL:

```html
<iframe src="https://qwksearch.com/?footer=0" width="100%" height="800"></iframe>
```

`0`, `false`, `off`, `no` and `hide` all hide it; `1`, `true`, `on`, `yes` and
`show` bring it back. The choice is kept in `sessionStorage` for the rest of
the session, so it survives the app's own navigation after the query string is
gone. Without the parameter the footer shows, as it does on qwksearch.com.

In code, `<FeaturesView showFooter={false} />` forces the same thing and
overrides the URL. The logic is in [`lib/site-footer.ts`](./lib/site-footer.ts).

## Scripts

Run from the repository root so Turborepo builds the workspace packages first,
or from this directory with `bun run <script>`.

| Script | What it does |
| --- | --- |
| `dev` | `next dev` on port 3000, opening a browser when ready. |
| `build` | `vinext build` → `dist/client` + the Worker bundle. `prebuild` builds the workspace packages first. |
| `dev:cf` | Builds, then `wrangler dev --local` — the real Worker with local bindings. |
| `deploy` / `deploy:staging` | `vinext deploy`, optionally against the `staging` environment. |
| `db:generate` | Generates a Drizzle migration into `drizzle/`. |
| `db:migrate` / `db:migrate:local` / `db:migrate:status` | Applies or lists migrations with Wrangler. |
| `db:studio` | Drizzle Studio. |
| `collab` / `collab:dev` | The Hocuspocus collaboration server, with and without `--watch`. See [`collaboration/`](collaboration/). |
| `test` / `test:coverage` | Vitest. |

## Deploying

Target: Cloudflare Workers. Once, per account:

```bash
bunx wrangler login
bunx wrangler d1 create qwksearch-new         # paste the id into wrangler.jsonc
bunx wrangler r2 bucket create qwksearch-uploads
bunx wrangler kv namespace create KV          # paste the id into wrangler.jsonc
bun run db:migrate                            # apply drizzle/ to the remote D1
```

Then the secrets — only `BETTER_AUTH_SECRET` is needed for a usable deploy
(sessions + "Sign in with QwkSearch" codes). Add Google (and friends) for
social login:

```bash
for NAME in BETTER_AUTH_SECRET GOOGLE_CLIENT_ID GOOGLE_CLIENT_SECRET \
            AUTH_RESEND_KEY OPENROUTER_API_KEY TAVILY_API_KEY OCTEN_API_KEY \
            QWKSEARCH_CONNECT_ORIGINS; do
  bunx wrangler secret put "$NAME"
done
```

In Google Cloud Console, authorize `{origin}/api/auth/callback/google` for
every host you serve. Partner embeds: see
[`docs/auth/login-with-qwksearch.md`](./docs/auth/login-with-qwksearch.md).

Also enable [Email Routing](https://developers.cloudflare.com/email-routing/)
on the zone and verify the `send_email` destination in
[`wrangler.jsonc`](./wrangler.jsonc), or set `AUTH_RESEND_KEY` — otherwise
outbound magic-link mail fails.

Ship it:

```bash
bun run build
bun run deploy                 # or deploy:staging for the staging environment
```

Two constraints worth knowing before a deploy fails on you:

- **`upload_source_maps` is off on purpose.** The unminified rsc/ssr bundles
  produced ~15.4 MB of maps, over Cloudflare's 15 MB gzipped cap, and the
  deploy was rejected with API error 10021.
- **`keep_vars: true` is load-bearing.** This config defines no `vars`, so
  without it every deploy would delete the plaintext variables set in the
  dashboard. Secrets survive either way.

## Tests

```bash
bun run test                                  # this app
bunx vitest run app/api/__tests__/some.test.ts
```
