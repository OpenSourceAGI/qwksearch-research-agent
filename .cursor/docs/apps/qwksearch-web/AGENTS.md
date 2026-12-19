# AGENTS.md — `apps/qwksearch-web`

The deployed product: Next.js (App Router) via **vinext** on **Cloudflare
Workers**, with D1 (Drizzle), KV, R2 and Better Auth. Full notes in
[`../../architecture/web-app.md`](../../architecture/web-app.md).

## Public blog

`/blog` is the Fumadocs blog under `app/(home)/blog`. Collection files live in
`content/blog` and load through `lib/source.ts` (`blogSource`, `blogAuthors`).
The Worker cannot scan the filesystem, so the source uses `import.meta.glob`
and the same `helpDocsMdxPlugin()` compile as `/docs`. Regular posts use the
announcement layout (category, date, title, authors, read time, Copy Link,
heading contents). Paper-tagged posts still render the research layout.
`/admin/blog` remains the D1 publisher.

## Wire up, don't reimplement

Route handlers under `app/api/*` are **thin**: parse, authorize, delegate to a
`packages/*` library, serialize. The UI is not here either —
`packages/ui/research-agent-ui` owns the chat window, result list, reader and
uploads; `packages/ui/reason-editor` owns the writing surface.

If you are writing extraction, ranking, agent or editor logic inside this app,
it belongs in a package.

## Things that bite

- **Bindings changed → regenerate the Cloudflare types** and commit them.
- **Never edit an applied migration.** Change the schema, generate, commit the
  new migration.
- **Tests run under Node — that does not prove the code runs on a Worker.**
  Node APIs outside `nodejs_compat`, filesystem assumptions and long CPU work
  all pass locally and fail in production. See
  [`web-app.md`](../../architecture/web-app.md).
- **Mount the research workspace through `components/layout/WorkspaceMount`**,
  never by importing `research-agent-ui/workspace` into a route. That entry
  carries the REASON editor's whole dependency tree, and a static import of it
  turns one dependency's module-scope `document` read into a 500 for the entire
  page. The mount loads it lazily inside a Suspense boundary, and **only in the
  browser**: the server renders the skeleton and never imports the entry. Don't
  let it back into SSR — `React.lazy` runs its loader on the server too, and
  evaluating that tree in the Worker blew the 128 MB isolate on `GET /`
  ("Dynamic import exceeded memory limits.").
- **The two builds do not fail the same way.** `bun run dev` is Turbopack;
  `bun run build` is vite/rolldown. An unresolvable
  `new URL("x", import.meta.url)` inside a dependency is a warning to rolldown
  and a fatal `Module not found` to Turbopack, which 500s the whole route that
  imported it — the root layout's `Providers` included, i.e. every page. The
  `turbopack.resolveAlias` entries in `next.config.mjs` exist for exactly that
  (see `lib/onnx/ort-bundle-stub.mjs`). A green `build` is not evidence `dev`
  boots, and vice versa.
- `worker/index.ts` is documented house style for a reason — read its comments
  before changing the entrypoint.
- **The Turnstile gate runs first in `worker/index.ts`** (`lib/turnstile`). It
  only ever interrupts a desktop browser's first HTML page view, and it is a
  no-op until `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` are set. Adding a
  path that must answer machines — a webhook, a feed, a health check — outside
  `/api/*` means adding it to the exempt list in
  `lib/turnstile/request-filter.ts`.
- **Every `/api/*` request is rate-limited in `worker/index.ts`**
  (`lib/rate-limit/api-limiter.ts`, limits set at `/admin/rate-limit`). A route
  that machines call from one IP — a webhook, a service-to-service endpoint —
  needs an exempt pattern in the defaults in `lib/rate-limit/api-rules.ts`, or
  the admin has to add one, or it will start answering `429`.
- **Site settings an admin sets must go in D1, not `lib/config`.** The config
  manager keeps values in memory: a write there is lost with the isolate and was
  never seen by the other ones, so a toggle appears to work and then reverts.
  `lib/news/settings.ts` (one row in `news_widget_settings`, edited from
  `/admin/news`) is the pattern to copy.
- **Everything `app/globals.css` imports is on every page's critical path.** It
  is render-blocking CSS for the whole site, so a remote `@import url(...)` or a
  package stylesheet with inlined fonts slows every first paint. Google Fonts
  load from `app/layout.tsx` instead (`lib/fonts/google-fonts.ts`), and the
  build strips any Google Fonts `@import` a dependency brings in.
- The `test-web-api.yml` workflow is path-filtered to this app and two packages;
  a change elsewhere won't run it.

## The collaboration server lives here too

`collaboration/server.ts` is a **Hocuspocus process**, not part of the Worker: a
Yjs room is a long-lived WebSocket holding CRDT state, which a Worker request
handler cannot hold. It is in this app because everything it decides comes from
this app's API — `app/api/collaboration/session` (token → user) and
`app/api/collaboration/access` (user + document → role) — and the decision
itself is in `lib/collaboration/rooms.ts`, unit-tested without a socket.

- **State is CRDT, not rows.** A Yjs document converges from concurrent edits;
  you cannot "fix" one by overwriting it. Never mutate a stored document outside
  the Yjs API.
- **Schema changes in `packages/ui/reason-editor` reach live rooms.** A document
  written under the old schema still has to load. Test the upgrade path, not
  just a fresh document.
- **A room is a permission boundary.** Anyone who can sync a room can read and
  write the document, so `/api/collaboration/access` is the check that keeps a
  second user out — it authorizes on connect, before any state is exchanged.
- **`/api/collaboration/access` names a user instead of reading a session**, so
  it is service-to-service only: it requires `REASON_COLLAB_SECRET` and refuses
  to answer in production when that secret is unset.
- Connections are long-lived. A leak there degrades slowly and then all at once;
  clean up on disconnect, including the error path.

Losing or corrupting a document is the worst outcome this service can produce —
weigh changes accordingly. `collaboration/README.md` has the run commands and
the full environment table.

## Commands

```bash
bun run dev        # from the root: turbo dev --filter=qwksearch-web
bun run build
bun run test
bun run collab:dev # the Hocuspocus server, ws://127.0.0.1:1234
```

## Debugging a server-render 500

A render failure on this stack is silent by default. vinext hands React's
`onError` to a renderer that only looks for redirect/not-found digests, and
when the app has no `global-error.tsx` a **shell** error is swallowed into a
built-in error document with `status: 500`. Cloudflare then records the
invocation as a bare `GET https://…/ → 500` — no message, no route, no stack.

Four pieces now make that failure legible. Read them together:

| Piece | Catches |
| --- | --- |
| `instrumentation.ts` → `onRequestError` | every unhandled render error, **unredacted**, with the route that was rendering |
| `app/global-error.tsx` | the shell error itself — its existence is what makes vinext rethrow instead of swallowing |
| `lib/debug/ssr-trace.ts` | `[ssr-trace]` breadcrumbs and `[ssr-error]` failures, on the Worker and in the browser |
| `lib/debug/marks/*` | import-order markers, so a module that throws *while being evaluated* is named |

How to read a trace:

- Join it to Cloudflare's invocation log by `cf-ray`, which `worker:request`
  prints first.
- **Read it by its last line.** A `…:begin` marker with no matching `:end`
  means a module in that import graph threw while being evaluated — the failure
  that 500s the whole route before React has a boundary (see #440, #451).
- A trace that reaches `layout:render:returning-tree` but never `home:page:render`
  puts the failure in the provider stack, not the page. The
  `home:stack:use*` breadcrumbs sit between the context hooks for the same
  reason: the missing one names the hook that threw.
- The `#N` counter restarts per module graph — the RSC and SSR environments
  each hold their own copy of the tracer, so one render prints two `#1`s. Order
  by the `+Nms` stamp, not by the counter.
- `worker:error-body` quotes the first ~1.2KB of any 5xx body, which tells
  vinext's built-in error document apart from this app's `global-error.tsx`.

Breadcrumbs are **on by default** — a trace that has to be enabled first is one
nobody has when it matters. Set the plain Worker Variable `QS_SSR_TRACE=off` in
the dashboard to silence them without a redeploy; `[ssr-error]` lines are never
silenced.
