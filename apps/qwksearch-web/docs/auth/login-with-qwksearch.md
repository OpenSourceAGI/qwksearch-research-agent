# Login with QwkSearch

Integrate QwkSearch sign-in into any third-party app with the existing
authorization-code + PKCE connect flow (`/connect`). Users see a consent
screen where they choose what to share — profile, plan, research access, chat
history, and which credentials (especially a QwkSearch API key).

This is **not** a full OIDC IdP. It is the first-party partner protocol already
used by embeds (debate-ai.com / research-agent-ui). Prefer it over inventing a
second auth server.

## Prerequisites (QwkSearch deployment)

| Secret / var | Purpose |
| --- | --- |
| `BETTER_AUTH_SECRET` | Session cookies **and** connect-code HMAC (required) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google login (optional but typical) |
| `AUTH_DISCORD_*` / `AUTH_LINKEDIN_*` | Other social logins (optional) |
| `AUTH_RESEND_KEY` or Cloudflare `EMAIL` binding | Magic-link email |
| `NEXT_PUBLIC_BASE_URL` | Canonical origin / OG links |
| `QWKSEARCH_CONNECT_ORIGINS` | Extra partner redirect origins |
| `QWKSEARCH_CONNECT_SECRET` | Optional; defaults to `BETTER_AUTH_SECRET` |

For every public host, register provider redirect URIs:

- `{origin}/api/auth/callback/google`
- `{origin}/api/auth/callback/discord`
- `{origin}/api/auth/callback/linkedin`

Better Auth uses a **dynamic `baseURL`** (`allowedHosts`) so apex, `beta.`,
preview, and localhost each build the matching callback automatically.

Apply migration `drizzle/0016_add_connect_grants.sql` so partner-scoped keys
can be stored.

## Partner integration (any app)

### 1. Allowlist your origin

Ask the QwkSearch operator to add your origin to `QWKSEARCH_CONNECT_ORIGINS`
(or use localhost during development).

### 2. Start the flow (your backend)

```ts
import { createHash, randomBytes } from "node:crypto";

function base64url(buf: Buffer) {
  return buf.toString("base64url");
}

const verifier = base64url(randomBytes(32));
const challenge = base64url(createHash("sha256").update(verifier).digest());
// Store verifier + state in an httpOnly cookie, then redirect:

const scope = [
  "profile",
  "plan",
  "research",
  "chat_history",
  "credentials:qwksearch",
].join(" ");

const url = new URL("https://qwksearch.com/connect");
url.searchParams.set("redirect_uri", "https://your.app/api/qwksearch/callback");
url.searchParams.set("state", state);
url.searchParams.set("code_challenge", challenge);
url.searchParams.set("code_challenge_method", "S256");
url.searchParams.set("scope", scope);
// redirect browser to url
```

Omit `scope` to request the default full set (same as above).

### 3. Consent UI (hosted by QwkSearch)

`/connect` signs the user in if needed (`/login?callbackURL=/connect?…`), then
shows checkboxes for each requested scope. Required: `profile`. Optional:
plan, research, chat history, and credential scopes the user can actually
grant.

### 4. Exchange the code

```http
POST /api/connect/token
Content-Type: application/json

{
  "code": "...",
  "redirect_uri": "https://your.app/api/qwksearch/callback",
  "code_verifier": "<pkce verifier>"
}
```

Response:

```json
{
  "token_type": "api_key",
  "api_key": "qwk_c_…",
  "scope": "profile plan research chat_history credentials:qwksearch",
  "user": { "id": "…", "name": "…", "email": "…", "image": null },
  "plan": "free",
  "upgrade_url": "https://…",
  "credentials": {
    "qwksearch": true,
    "google_drive": false,
    "notebooklm": false
  }
}
```

`api_key` is `null` when the user did not grant API access. Keys starting with
`qwk_c_` are **partner-scoped grants** (hashed in `connect_grant`). They are
not the user's personal Settings key.

### 5. Call QwkSearch APIs

```http
GET /api/agent/chats
X-API-Key: qwk_c_…
```

Or use `research-agent-ui`'s `createQwkSearchConnectAuthClient` so the embed
attaches the key automatically.

Refresh profile/plan with `GET /api/connect/me` and the same header.

## Scopes

| Scope | What it allows |
| --- | --- |
| `profile` | Name, email, image (always required) |
| `plan` | Plan key + upgrade URL |
| `research` | Run research agent chats as the user |
| `chat_history` | List / open existing chats |
| `credentials:qwksearch` (alias `api_key`) | Issue a partner-scoped API key |
| `credentials:google_drive` | Authorize the key to use Drive via QwkSearch APIs when linked |
| `credentials:notebooklm` | Authorize the key to use NotebookLM via QwkSearch APIs when linked |

**Credentials stay on QwkSearch.** Granting a credential scope does **not**
export Google cookies or provider secrets to your app. It authorizes the
scoped key to invoke QwkSearch endpoints that use those connectors.

Site-wide model provider keys (OpenRouter, etc.) are deployment secrets, not
per-user shareable credentials. Partners use QwkSearch models through
`research`.

## Revocation

- Partner: call your disconnect endpoint and drop the stored `qwk_c_` key.
- User: regenerate the personal API key in Settings (does not auto-revoke
  every grant yet); disconnect on the partner site to drop that grant's use.
- Operators: soft-revoke rows in `connect_grant` (`revoked_at`).

## Related files

- `lib/auth/connect.ts` — PKCE codes, allowlist
- `lib/auth/connect-scopes.ts` — scope catalog
- `lib/auth/connect-grants.ts` — partner keys
- `app/connect/page.tsx` — consent UI
- `packages/ui/research-agent-ui` — embed client
