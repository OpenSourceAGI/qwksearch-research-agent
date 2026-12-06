import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { oneTap, openAPI, magicLink, anonymous } from "better-auth/plugins";
import { getDB } from "../database";
import * as schema from "../database/schema";
import { getCloudflareContext } from "../cloudflare/context";
import { detectVpnAndLocation } from "../cloudflare/ip-geolocation";
import { config } from "../config/site";
import { createStripePlugin } from "../billing/stripe";

export interface Env {
  EMAIL: {
    send: (message: {
      from: string;
      to: string | string[];
      subject: string;
      text?: string;
      html?: string;
    }) => Promise<{ id: string }>;
  };
}

/**
 * Reduces a configured entry to the bare origin better-auth compares against.
 * Non-wildcard entries are matched by exact string equality with the request's
 * origin, so a stray trailing slash or path (`https://qwksearch.com/`) would
 * silently never match. Wildcard patterns are passed through untouched — they
 * are glob-matched, not parsed as URLs.
 */
function normalizeTrustedOrigin(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  if (trimmed.includes("*") || trimmed.includes("?")) return trimmed;
  try {
    return new URL(trimmed).origin;
  } catch {
    return trimmed.replace(/\/+$/, "");
  }
}

/** The origin this request was actually addressed to, or undefined if unparseable. */
function originOfRequest(request: Request | undefined): string | undefined {
  if (!request?.url) return undefined;
  try {
    return new URL(request.url).origin;
  } catch {
    return undefined;
  }
}

async function authBuilder() {
  const db = getDB();

  const socialProviders: Record<
    string,
    { clientId: string; clientSecret: string; scope?: string[] }
  > = {};

  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    socialProviders.google = {
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      // Signing in asks for identity only. The same OAuth client also backs
      // the optional Google Drive connector (lib/integrations/googleDocsService),
      // and none of that connector's scopes may leak into the login consent
      // screen: a first-time Google sign-in should read "name, email address,
      // profile picture", never "see and download all your Google Drive
      // files". Drive access is granted separately and incrementally, the
      // first time the user actually connects Drive. Pinning the list here
      // (rather than relying on the provider default) keeps it that way.
      scope: ["openid", "email", "profile"],
    };
  }

  if (process.env.AUTH_DISCORD_ID && process.env.AUTH_DISCORD_SECRET) {
    socialProviders.discord = {
      clientId: process.env.AUTH_DISCORD_ID,
      clientSecret: process.env.AUTH_DISCORD_SECRET,
    };
  }

  if (process.env.AUTH_LINKEDIN_ID && process.env.AUTH_LINKEDIN_SECRET) {
    socialProviders.linkedin = {
      clientId: process.env.AUTH_LINKEDIN_ID,
      clientSecret: process.env.AUTH_LINKEDIN_SECRET,
    };
  }

  // Origins allowed to make authenticated requests. The app is served from
  // several hosts that all share the same auth backend (production apex, the
  // `beta.` subdomain, preview builds, and localhost during development).
  // Without listing them here, better-auth rejects cross-subdomain requests
  // and omits the CORS headers, which surfaced as a blocked preflight when
  // signing in from beta.qwksearch.com. Extra origins can be supplied via the
  // BETTER_AUTH_TRUSTED_ORIGINS env var (comma-separated).
  const staticTrustedOrigins = Array.from(
    new Set(
      [
        config.baseUrl,
        "https://qwksearch.com",
        "https://*.qwksearch.com",
        "http://localhost:3000",
        ...(process.env.BETTER_AUTH_TRUSTED_ORIGINS?.split(",") ?? []),
      ]
        .map(normalizeTrustedOrigin)
        .filter((origin): origin is string => Boolean(origin)),
    ),
  );

  const stripePlugin = createStripePlugin();

  // Canonical public origin used as the dynamic-baseURL fallback when the
  // request host is missing or not allowlisted (SSR, background jobs).
  const fallbackBaseUrl = config.baseUrl || "http://localhost:3000";
  let fallbackHost = "localhost:3000";
  try {
    fallbackHost = new URL(fallbackBaseUrl).host;
  } catch {
    /* keep default */
  }

  // Extra hosts from BETTER_AUTH_TRUSTED_ORIGINS (origins → hosts).
  const extraHosts = (process.env.BETTER_AUTH_TRUSTED_ORIGINS?.split(",") ?? [])
    .map((value) => {
      const origin = normalizeTrustedOrigin(value);
      if (!origin) return undefined;
      try {
        return new URL(origin.includes("://") ? origin : `https://${origin}`).host;
      } catch {
        return origin.replace(/^https?:\/\//, "").replace(/\/+$/, "");
      }
    })
    .filter((host): host is string => Boolean(host));

  const authSecret = process.env.BETTER_AUTH_SECRET;
  if (!authSecret) {
    console.warn(
      "[auth] BETTER_AUTH_SECRET is not set. Sessions will not survive Worker restarts and connect codes cannot be signed.",
    );
  }

  return betterAuth({
    // Dynamic base URL (better-auth ≥1.7): OAuth redirect_uri and cookies are
    // built from the request Host, so apex / beta / preview / localhost each
    // get a matching callback instead of always using NEXT_PUBLIC_BASE_URL.
    // Without this, signing in on qwksearch.com while baseURL pointed at
    // beta.qwksearch.com sent Google back to the wrong host.
    baseURL: {
      allowedHosts: [
        "qwksearch.com",
        "www.qwksearch.com",
        "*.qwksearch.com",
        "localhost:*",
        "127.0.0.1:*",
        fallbackHost,
        ...extraHosts,
      ],
      protocol: "auto",
      fallback: fallbackBaseUrl,
    },
    ...(authSecret ? { secret: authSecret } : {}),
    // Resolved per request so the origin the app is actually being served from
    // is always trusted. The static list can only ever name hosts known at
    // build time, so any other one (a *.workers.dev deploy, a preview URL, a
    // dev server on a port other than 3000, an apex/`www.` variant) had its
    // POST /api/auth/sign-in/social rejected with a 403 by better-auth's
    // origin check, which is what broke the login page. Echoing the request's
    // own origin does not weaken CSRF protection: a cross-site request carries
    // the attacker's `Origin` header, never this host's, so it still fails.
    trustedOrigins: (request: Request) => {
      const self = originOfRequest(request);
      return self ? [...staticTrustedOrigins, self] : staticTrustedOrigins;
    },
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema,
    }),
    emailAndPassword: {
      enabled: true,
    },
    // The `session` table carries two extra columns beyond better-auth's core
    // model (`city`, `is_vpn`) — see drizzle migration
    // 0005_add_session_location_vpn. Declaring them here lets better-auth
    // accept the values written by the databaseHook below. `input: false`
    // keeps them server-derived only (clients can't set them).
    session: {
      additionalFields: {
        city: {
          type: "string",
          required: false,
          input: false,
        },
        state: {
          type: "string",
          required: false,
          input: false,
        },
        isVpn: {
          type: "boolean",
          required: false,
          defaultValue: false,
          input: false,
        },
      },
    },
    // Populate the geolocation columns from the request IP whenever a session
    // is created (any sign-in path: password, social, one-tap, magic link).
    // detectVpnAndLocation is fully fault-tolerant and returns a neutral
    // result on any failure, so this never blocks authentication.
    databaseHooks: {
      session: {
        create: {
          before: async (session) => {
            const { city, state, isVpn } = await detectVpnAndLocation(
              session.ipAddress,
            );
            return {
              data: {
                ...session,
                city: city ?? undefined,
                state: state ?? undefined,
                isVpn,
              },
            };
          },
        },
      },
    },
    socialProviders,
    user: {
      deleteUser: {
        enabled: true,
      },
    },
    emailVerification: {
      sendOnSignUp: false,
      autoSignInAfterVerification: true,
    },
    plugins: [
      oneTap(),
      openAPI(),
      anonymous(),
      magicLink({
        sendMagicLink: async ({ email, url }) => {
          const subject = `Sign in to ${config.appName}`;
          const html = `<p>Click the link below to sign in to ${config.appName}:</p><p><a href="${url}">Sign in</a></p><p>This link expires in 5 minutes.</p>`;
          const from = config.appEmail || "noreply@example.com";

          try {
            // Prefer the Cloudflare Email Workers binding when present.
            const ctx = getCloudflareContext();
            const env = ctx.env as Env;
            if (env?.EMAIL?.send) {
              await env.EMAIL.send({ from, to: email, subject, html });
              return;
            }
          } catch (error) {
            // Fall through to Resend when the binding is missing (local Node)
            // or send failed; Resend is the documented AUTH_RESEND_KEY path.
            console.warn("[auth] EMAIL binding unavailable, trying Resend:", error);
          }

          const resendKey = process.env.AUTH_RESEND_KEY;
          if (!resendKey) {
            console.error("[auth] Magic link send failed: no EMAIL binding and AUTH_RESEND_KEY unset");
            throw new Error("EMAIL binding not configured");
          }

          try {
            const res = await fetch("https://api.resend.com/emails", {
              method: "POST",
              headers: {
                Authorization: `Bearer ${resendKey}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ from, to: email, subject, html }),
            });
            if (!res.ok) {
              const body = await res.text().catch(() => "");
              throw new Error(`Resend ${res.status}: ${body.slice(0, 200)}`);
            }
          } catch (error) {
            console.error("[auth] Magic link send failed:", error);
            throw error;
          }
        },
        expiresIn: 300,
        disableSignUp: false,
      }),
      // Subscriptions via Stripe Payment Links; only when keys are configured.
      ...(stripePlugin ? [stripePlugin] : []),
    ],
  });
}

type AuthInstance = Awaited<ReturnType<typeof authBuilder>>;

let authInstance: AuthInstance | null = null;

export async function initAuth(): Promise<AuthInstance> {
  if (!authInstance) {
    authInstance = await authBuilder();
  }
  return authInstance;
}

// Lazy proxy — auth is not initialized at module load (safe for CF Workers).
// Supports auth.handler(req) and auth.api.method(...) call patterns.
export const auth: AuthInstance = new Proxy({} as AuthInstance, {
  has() { return true; },
  get(_, prop) {
    const key = prop as string;
    return new Proxy(
      async (...args: unknown[]) => {
        const instance = await initAuth();
        return (instance as any)[key](...args);
      },
      {
        has() { return true; },
        get(_, subProp) {
          const sub = subProp as string;
          if (sub === "then" || sub === "catch" || sub === "finally") return undefined;
          return async (...args: unknown[]) => {
            const instance = await initAuth();
            return (instance as any)[key][sub](...args);
          };
        },
      },
    );
  },
});

import { headers } from "next/headers";

export interface AuthSession {
  session: {
    id: string;
    userId: string;
    expiresAt: Date;
  };
  user: {
    id: string;
    name: string;
    email: string;
    image?: string;
  };
}

/**
 * Get current session from request headers
 * Returns null if not authenticated
 */
export async function getSession(): Promise<AuthSession | null> {
  try {
    const authInstance = await initAuth();
    const session = await authInstance.api.getSession({
      headers: await headers(),
    });

    return session;
  } catch (error) {
    console.error("Session retrieval error:", error);
    return null;
  }
}

/**
 * Get session or throw 401 error
 * Use this in protected API routes
 */
export async function requireSession(): Promise<AuthSession> {
  const session = await getSession();

  if (!session) {
    throw new Error("Unauthorized");
  }

  return session;
}

/**
 * Get user ID from session
 * Returns null if not authenticated
 */
export async function getUserId(): Promise<string | null> {
  const session = await getSession();
  return session?.user?.id ?? null;
}

/**
 * Require user ID or throw
 */
export async function requireUserId(): Promise<string> {
  const session = await requireSession();
  return session.user.id;
}
