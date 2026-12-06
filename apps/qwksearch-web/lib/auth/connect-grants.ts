/**
 * @fileoverview Partner-scoped API keys issued by "Sign in with QwkSearch".
 *
 * Unlike the user's single `user.api_key`, a connect grant is bound to one
 * partner origin and a set of scopes. Revoking one grant (or regenerating the
 * global key) does not automatically revoke the other — Settings can list
 * grants later; for now token exchange mints a fresh grant per approve.
 */
import { and, eq, isNull } from "drizzle-orm";
import { getDB } from "@/lib/database";
import { connectGrant as connectGrantTable } from "@/lib/database/schema";
import type { ConnectScopeId } from "./connect-scopes";
import { formatConnectScopes, parseConnectScopes } from "./connect-scopes";

const GRANT_PREFIX = "qwk_c_";

export interface ConnectGrantRecord {
  id: string;
  userId: string;
  clientOrigin: string;
  scopes: ConnectScopeId[];
  /** The plaintext key — only available at mint time. */
  apiKey?: string;
  keyPrefix: string;
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** True when a key looks like a connect grant (not a legacy `qwk_<uuid>` key). */
export function isConnectGrantKey(apiKey: string): boolean {
  return apiKey.startsWith(GRANT_PREFIX);
}

/** Mints a new grant row and returns the plaintext key once. */
export async function mintConnectGrant(input: {
  userId: string;
  clientOrigin: string;
  scopes: readonly ConnectScopeId[];
}): Promise<ConnectGrantRecord> {
  const id = crypto.randomUUID().replace(/-/g, "");
  const secret = base64UrlEncode(crypto.getRandomValues(new Uint8Array(32)));
  const apiKey = `${GRANT_PREFIX}${id}_${secret}`;
  const keyHash = await sha256Hex(apiKey);
  const keyPrefix = `${GRANT_PREFIX}${id.slice(0, 8)}`;
  const now = new Date();

  const db = getDB();
  await db.insert(connectGrantTable).values({
    id,
    userId: input.userId,
    clientOrigin: input.clientOrigin,
    scopes: formatConnectScopes(input.scopes),
    keyHash,
    keyPrefix,
    createdAt: now,
    updatedAt: now,
  });

  return {
    id,
    userId: input.userId,
    clientOrigin: input.clientOrigin,
    scopes: [...input.scopes],
    apiKey,
    keyPrefix,
  };
}

/** Looks up an active grant by plaintext key. */
export async function findConnectGrantByKey(
  apiKey: string,
): Promise<ConnectGrantRecord | null> {
  if (!isConnectGrantKey(apiKey)) return null;
  const keyHash = await sha256Hex(apiKey);
  const db = getDB();
  const [row] = await db
    .select({
      id: connectGrantTable.id,
      userId: connectGrantTable.userId,
      clientOrigin: connectGrantTable.clientOrigin,
      scopes: connectGrantTable.scopes,
      keyPrefix: connectGrantTable.keyPrefix,
    })
    .from(connectGrantTable)
    .where(and(eq(connectGrantTable.keyHash, keyHash), isNull(connectGrantTable.revokedAt)))
    .limit(1);
  if (!row) return null;

  // Best-effort last-used stamp; never fail auth on it.
  try {
    await db
      .update(connectGrantTable)
      .set({ lastUsedAt: new Date(), updatedAt: new Date() })
      .where(eq(connectGrantTable.id, row.id));
  } catch {
    /* ignore */
  }

  return {
    id: row.id,
    userId: row.userId,
    clientOrigin: row.clientOrigin,
    scopes: parseConnectScopes(row.scopes),
    keyPrefix: row.keyPrefix,
  };
}

/** Soft-revokes every active grant for a user (e.g. after regenerating the global key). */
export async function revokeConnectGrantsForUser(userId: string): Promise<number> {
  const db = getDB();
  const now = new Date();
  const result = await db
    .update(connectGrantTable)
    .set({ revokedAt: now, updatedAt: now })
    .where(and(eq(connectGrantTable.userId, userId), isNull(connectGrantTable.revokedAt)));
  // drizzle/d1 may not return a count; treat as best-effort
  return (result as { rowsAffected?: number })?.rowsAffected ?? 0;
}
