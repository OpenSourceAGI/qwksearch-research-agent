/**
 * @fileoverview Scopes for "Sign in with QwkSearch" (lib/auth/connect.ts).
 *
 * Partners request a space-delimited `scope` on `/connect`. The consent screen
 * lists each requested scope as a checkbox so the user can choose what to
 * grant — especially whether the partner receives an API key, and whether that
 * key may run research, read chat history, or use linked credentials.
 *
 * Credentials stay on QwkSearch: granting `credentials:qwksearch` (or the
 * legacy alias `api_key`) issues a partner-scoped key that can call QwkSearch
 * APIs as the user within the other granted scopes. Raw Google / NotebookLM
 * secrets are never copied to the partner; those scopes only authorize the
 * key to invoke QwkSearch endpoints that use those connectors on the user's
 * behalf.
 */

export const CONNECT_SCOPE_IDS = [
  "profile",
  "plan",
  "research",
  "chat_history",
  "api_key",
  "credentials:qwksearch",
  "credentials:google_drive",
  "credentials:notebooklm",
] as const;

export type ConnectScopeId = (typeof CONNECT_SCOPE_IDS)[number];

export interface ConnectScopeDefinition {
  id: ConnectScopeId;
  /** Short label on the consent checkboxes. */
  label: string;
  /** One-line explanation under the checkbox. */
  description: string;
  /**
   * When true, the partner asked for it and the user cannot uncheck it on the
   * consent screen (identity is the floor of every connect grant).
   */
  required?: boolean;
  /**
   * Only offer this scope when the user actually has the underlying resource
   * (e.g. a linked NotebookLM login). Unknown → always offer.
   */
  requiresCredential?: "google_drive" | "notebooklm" | "qwksearch";
}

/** Catalog shown on `/connect` and documented for partners. */
export const CONNECT_SCOPE_CATALOG: readonly ConnectScopeDefinition[] = [
  {
    id: "profile",
    label: "Profile",
    description: "Your name, email address, and profile picture",
    required: true,
  },
  {
    id: "plan",
    label: "Plan",
    description: "Your QwkSearch plan and a link to upgrade it",
  },
  {
    id: "research",
    label: "Research chats",
    description: "Run research agent chats as you on QwkSearch",
  },
  {
    id: "chat_history",
    label: "Chat history",
    description: "List and open your existing research chats",
  },
  {
    id: "credentials:qwksearch",
    label: "QwkSearch API key",
    description: "A partner-scoped API key that acts as you within the scopes you grant",
    requiresCredential: "qwksearch",
  },
  {
    id: "credentials:google_drive",
    label: "Google Drive",
    description: "Use your linked Google Drive through QwkSearch APIs (files stay on Google)",
    requiresCredential: "google_drive",
  },
  {
    id: "credentials:notebooklm",
    label: "NotebookLM",
    description: "Use your linked NotebookLM session through QwkSearch APIs",
    requiresCredential: "notebooklm",
  },
];

/**
 * Default when the partner omits `scope`: today's pre-scopes behaviour
 * (profile + plan + research + history + API key).
 */
export const DEFAULT_CONNECT_SCOPES: readonly ConnectScopeId[] = [
  "profile",
  "plan",
  "research",
  "chat_history",
  "credentials:qwksearch",
];

const SCOPE_SET = new Set<string>(CONNECT_SCOPE_IDS);

/** Maps the legacy `api_key` token onto the credentials scope. */
function canonicalizeScope(raw: string): ConnectScopeId | null {
  const value = raw.trim().toLowerCase();
  if (!value) return null;
  if (value === "api_key") return "credentials:qwksearch";
  if (SCOPE_SET.has(value)) return value as ConnectScopeId;
  return null;
}

/**
 * Parses a space-delimited OAuth-style scope string into known ids.
 * Unknown tokens are dropped. An empty / missing string yields the defaults.
 */
export function parseConnectScopes(raw: string | null | undefined): ConnectScopeId[] {
  if (raw == null || !String(raw).trim()) {
    return [...DEFAULT_CONNECT_SCOPES];
  }
  const seen = new Set<ConnectScopeId>();
  const out: ConnectScopeId[] = [];
  for (const part of String(raw).split(/[\s+]+/)) {
    const id = canonicalizeScope(part);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  // Profile is always implied — a connect grant without identity is useless.
  if (!seen.has("profile")) {
    out.unshift("profile");
  }
  return out.length ? out : [...DEFAULT_CONNECT_SCOPES];
}

/** Space-delimited form for token responses and OpenAPI examples. */
export function formatConnectScopes(scopes: readonly ConnectScopeId[]): string {
  return scopes.join(" ");
}

export function hasConnectScope(
  scopes: readonly string[] | null | undefined,
  needed: ConnectScopeId | "api_key",
): boolean {
  if (!scopes?.length) return false;
  const want = needed === "api_key" ? "credentials:qwksearch" : needed;
  return scopes.includes(want) || (want === "credentials:qwksearch" && scopes.includes("api_key"));
}

/**
 * Whether the grant should mint / return a partner API key.
 * `research` alone still needs a key to call agent routes, so it implies one.
 */
export function scopesNeedApiKey(scopes: readonly ConnectScopeId[]): boolean {
  return (
    hasConnectScope(scopes, "credentials:qwksearch") ||
    hasConnectScope(scopes, "research") ||
    hasConnectScope(scopes, "chat_history")
  );
}

/** Catalog entries for the scopes a partner requested (after parse). */
export function connectScopeDefinitions(
  scopes: readonly ConnectScopeId[],
): ConnectScopeDefinition[] {
  const byId = new Map(CONNECT_SCOPE_CATALOG.map((entry) => [entry.id, entry]));
  // `api_key` was canonicalized away; surface the credentials row instead.
  return scopes
    .map((id) => byId.get(id === "api_key" ? "credentials:qwksearch" : id))
    .filter((entry): entry is ConnectScopeDefinition => Boolean(entry));
}

/**
 * Whether a scoped connect-grant key may call this agent path. Cookie sessions
 * and personal API keys pass unrestricted (`scopes` undefined).
 */
export function grantAllowsAgentPath(
  scopes: readonly string[] | undefined,
  pathname: string,
): boolean {
  if (!scopes) return true;
  const path = pathname.replace(/\/+$/, "") || "/";
  const isHistory =
    path === "/api/agent/chats" ||
    path.startsWith("/api/agent/chats/") ||
    path === "/api/agent/messages" ||
    path.startsWith("/api/agent/messages/");

  if (isHistory) {
    if (path === "/api/agent/chats" || path.startsWith("/api/agent/chats/search")) {
      return hasConnectScope(scopes, "chat_history") || hasConnectScope(scopes, "research");
    }
    return hasConnectScope(scopes, "research") || hasConnectScope(scopes, "chat_history");
  }

  return hasConnectScope(scopes, "research");
}

/**
 * Intersects partner-requested scopes with what the user approved on the
 * consent form. Required scopes from the request are always kept.
 */
export function resolveGrantedScopes(
  requested: readonly ConnectScopeId[],
  approvedRaw: string | string[] | null | undefined,
): ConnectScopeId[] {
  const approved = new Set(
    (Array.isArray(approvedRaw)
      ? approvedRaw
      : typeof approvedRaw === "string"
        ? approvedRaw.split(/[\s,]+/)
        : []
    )
      .map((value) => canonicalizeScope(value))
      .filter((value): value is ConnectScopeId => Boolean(value)),
  );

  const definitions = connectScopeDefinitions(requested);
  const granted: ConnectScopeId[] = [];
  for (const def of definitions) {
    if (def.required || approved.has(def.id)) {
      if (!granted.includes(def.id)) granted.push(def.id);
    }
  }
  if (!granted.includes("profile")) granted.unshift("profile");
  return granted;
}
