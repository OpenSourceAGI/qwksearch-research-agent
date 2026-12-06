/**
 * @fileoverview Session lookup for the research-agent API (`/api/agent/*`)
 * that also accepts a user's API key.
 *
 * A site embedding the research agent (debate-ai.com, via "Sign in with
 * QwkSearch" — see ./connect.ts) has no QwkSearch cookie to send; it sends the
 * linked user's key as `X-API-Key` or `Authorization: Bearer` instead. Here a
 * valid key resolves to that user, so chats, history and plan-gated models
 * work in the embed exactly as they do on qwksearch.com.
 *
 * Connect grant keys (`qwk_c_…`) carry scopes. Without `research`, they cannot
 * use agent routes; without `chat_history`, list/search of existing chats is
 * refused. Personal `user.api_key` values and cookie sessions remain
 * unrestricted.
 *
 * Deliberately limited to the agent routes: account management (`/api/user`,
 * password, sessions, deletion) still requires a real sign-in, so a leaked
 * key can't be used to take over the account. The key is read from headers
 * only — never the query string, which ends up in logs.
 */
import { headers } from "next/headers";
import { getSession as getCookieSession, type AuthSession } from "./session";
import { validateApiKey } from "./api-key";
import { grantAllowsAgentPath, hasConnectScope } from "./connect-scopes";

export { grantAllowsAgentPath };

export type AgentAuthSession = AuthSession & {
  /** Present on connect-grant keys; absent means full (cookie / personal key). */
  scopes?: string[];
  grantId?: string;
};

/** The API key in a request's headers, if any. */
export function apiKeyFromHeaders(h: Pick<Headers, "get">): string | null {
  const direct = h.get("x-api-key")?.trim();
  if (direct) return direct;
  const bearer = h.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  return bearer || null;
}

async function sessionFromApiKey(): Promise<AgentAuthSession | null> {
  let key: string | null = null;
  let pathname = "";
  try {
    const h = await headers();
    key = apiKeyFromHeaders(h);
    // next/headers doesn't expose the URL; callers that need path checks pass
    // through requireUserIdForPath. Here we only gate on research broadly.
  } catch {
    return null;
  }
  if (!key) return null;

  const result = await validateApiKey(key);
  if (!result.valid || !result.user?.id || result.user.id === "master") return null;

  if (result.scopes && !hasConnectScope(result.scopes, "research") && !hasConnectScope(result.scopes, "chat_history")) {
    return null;
  }

  return {
    session: {
      id: result.grantId ? `connect-grant:${result.grantId}` : `api-key:${result.user.id}`,
      userId: result.user.id,
      expiresAt: new Date(Date.now() + 60_000),
    },
    user: { id: result.user.id, name: result.user.name, email: result.user.email },
    scopes: result.scopes,
    grantId: result.grantId,
  };
}

export async function getSession(): Promise<AgentAuthSession | null> {
  const session = await getCookieSession();
  if (session) return session;
  return sessionFromApiKey();
}

export async function requireSession(): Promise<AgentAuthSession> {
  const session = await getSession();
  if (!session) throw new Error("Unauthorized");
  return session;
}

export async function getUserId(): Promise<string | null> {
  return (await getSession())?.user?.id ?? null;
}

export async function requireUserId(): Promise<string> {
  return (await requireSession()).user.id;
}

/**
 * Like requireUserId, but refuses connect-grant keys that lack the scope for
 * `pathname` (e.g. `/api/agent/chats`).
 */
export async function requireUserIdForPath(pathname: string): Promise<string> {
  const session = await requireSession();
  if (!grantAllowsAgentPath(session.scopes, pathname)) {
    throw new Error("Forbidden: missing scope");
  }
  return session.user.id;
}
