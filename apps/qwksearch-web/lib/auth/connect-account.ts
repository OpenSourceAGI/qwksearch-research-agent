/**
 * @fileoverview The account summary a connected partner site receives from
 * `/api/connect/token` and `/api/connect/me`: profile, scoped API key, plan,
 * upgrade link, and which credentials the user has linked. See ./connect.ts.
 */
import { and, eq, inArray } from "drizzle-orm";
import { getDB } from "@/lib/database";
import { subscription as subscriptionTable, user as userTable } from "@/lib/database/schema";
import { buildUpgradeUrl, getPaidPlans, planKey } from "@/lib/billing/payment-links";
import { mintConnectGrant } from "./connect-grants";
import {
  formatConnectScopes,
  hasConnectScope,
  parseConnectScopes,
  scopesNeedApiKey,
  type ConnectScopeId,
} from "./connect-scopes";
import { newApiKey } from "./connect";

export interface ConnectCredentialsAvailability {
  /** Always true — every account can mint a QwkSearch API key. */
  qwksearch: boolean;
  /** User has a Google account row (Drive connector may still need browser cookies). */
  google_drive: boolean;
  /** User has NotebookLM credentials stored in KV. */
  notebooklm: boolean;
}

export interface ConnectAccount {
  user: { id: string; name: string; email: string; image: string | null };
  /**
   * Partner-scoped key when scopes allow one; otherwise null. Legacy full
   * `user.api_key` is still minted for the account so Settings keeps working.
   */
  apiKey: string | null;
  /** Lower-case plan key (`"free"`, `"pro"`, …). */
  plan: string;
  /** Stripe Payment Link for the next paid plan, tied to this user; null when already paid. */
  upgradeUrl: string | null;
  /** Scopes this response was built for. */
  scopes: ConnectScopeId[];
  /** Which shareable credentials the user currently has. */
  credentials: ConnectCredentialsAvailability;
}

/** Subscription states better-auth-stripe treats as paid. */
const PAID_STATUSES = ["active", "trialing"];

async function notebooklmLinked(userId: string): Promise<boolean> {
  try {
    const { hasCredentials } = await import("@/lib/notebooklm/credentials");
    return await hasCredentials(userId);
  } catch {
    return false;
  }
}

async function googleAccountLinked(userId: string): Promise<boolean> {
  try {
    const db = getDB();
    const { account } = await import("@/lib/database/schema");
    const [row] = await db
      .select({ id: account.id })
      .from(account)
      .where(and(eq(account.userId, userId), eq(account.providerId, "google")))
      .limit(1);
    return Boolean(row);
  } catch {
    return false;
  }
}

/** Linked credentials the consent UI can offer to share. */
export async function loadConnectCredentials(
  userId: string,
): Promise<ConnectCredentialsAvailability> {
  const [google_drive, notebooklm] = await Promise.all([
    googleAccountLinked(userId),
    notebooklmLinked(userId),
  ]);
  return { qwksearch: true, google_drive, notebooklm };
}

/**
 * Loads the account summary for a QwkSearch user, minting their personal API
 * key on first use (as `GET /api/user` does). When `clientOrigin` + scopes that
 * need a key are provided, also mints a partner-scoped grant key.
 */
export async function loadConnectAccount(
  userId: string,
  options?: {
    scopes?: readonly ConnectScopeId[] | string | null;
    clientOrigin?: string | null;
    /** When true, mint a new grant key if scopes allow. */
    mintGrant?: boolean;
  },
): Promise<ConnectAccount | null> {
  const db = getDB();
  const [u] = await db
    .select({
      id: userTable.id,
      name: userTable.name,
      email: userTable.email,
      image: userTable.image,
      apiKey: userTable.apiKey,
    })
    .from(userTable)
    .where(eq(userTable.id, userId))
    .limit(1);
  if (!u) return null;

  // Keep the personal Settings key available even when partners get grants.
  let personalKey = u.apiKey;
  if (!personalKey) {
    personalKey = newApiKey();
    await db.update(userTable).set({ apiKey: personalKey, updatedAt: new Date() }).where(eq(userTable.id, userId));
  }

  const scopes = parseConnectScopes(
    typeof options?.scopes === "string"
      ? options.scopes
      : options?.scopes
        ? formatConnectScopes(options.scopes)
        : undefined,
  );

  let plan = "free";
  try {
    const [sub] = await db
      .select({ plan: subscriptionTable.plan })
      .from(subscriptionTable)
      .where(and(eq(subscriptionTable.referenceId, userId), inArray(subscriptionTable.status, PAID_STATUSES)))
      .limit(1);
    if (sub?.plan) plan = sub.plan.toLowerCase();
  } catch (error) {
    console.warn("[connect] subscription lookup failed:", error);
  }

  const nextPlan = plan === "free" ? getPaidPlans()[0] : undefined;
  const upgradeUrl = nextPlan && planKey(nextPlan) !== plan ? buildUpgradeUrl(nextPlan.url, u) : null;
  const credentials = await loadConnectCredentials(userId);

  let apiKey: string | null = null;
  if (options?.mintGrant && options.clientOrigin && scopesNeedApiKey(scopes)) {
    const grant = await mintConnectGrant({
      userId,
      clientOrigin: options.clientOrigin,
      scopes,
    });
    apiKey = grant.apiKey ?? null;
  } else if (!options?.mintGrant && scopesNeedApiKey(scopes)) {
    // /me and non-minting callers: do not re-issue keys; omit the secret.
    apiKey = null;
  }

  return {
    user: hasConnectScope(scopes, "profile")
      ? { id: u.id, name: u.name, email: u.email, image: u.image ?? null }
      : { id: u.id, name: "", email: "", image: null },
    apiKey,
    plan: hasConnectScope(scopes, "plan") ? plan : "free",
    upgradeUrl: hasConnectScope(scopes, "plan") ? upgradeUrl : null,
    scopes,
    credentials,
  };
}
