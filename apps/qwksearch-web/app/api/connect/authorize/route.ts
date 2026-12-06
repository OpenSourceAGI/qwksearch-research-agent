/**
 * @fileoverview The consent step of "Sign in with QwkSearch" (lib/auth/connect.ts).
 *
 * GET  describes a pending request for the `/connect` page: which partner is
 *      asking, who (if anyone) is signed in, the requested scopes, and which
 *      credentials the user can share.
 * POST is the consent form's submit. Approving issues a two-minute code bound
 *      to the scopes the user checked, and redirects to the partner's
 *      `redirect_uri`; denying redirects there with `error=access_denied`.
 */
import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import {
  connectSecret,
  isValidPkceValue,
  resolveConnectClient,
  signConnectCode,
  withQuery,
} from "@/lib/auth/connect";
import { loadConnectCredentials } from "@/lib/auth/connect-account";
import {
  connectScopeDefinitions,
  formatConnectScopes,
  parseConnectScopes,
  resolveGrantedScopes,
} from "@/lib/auth/connect-scopes";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const client = resolveConnectClient(params.get("redirect_uri"));
  if (!client) {
    return NextResponse.json({ error: "invalid_redirect_uri" }, { status: 400 });
  }
  const session = await getSession();
  const scopes = parseConnectScopes(params.get("scope"));
  const credentials = session?.user?.id
    ? await loadConnectCredentials(session.user.id)
    : { qwksearch: true, google_drive: false, notebooklm: false };

  return NextResponse.json({
    client,
    user: session?.user
      ? { name: session.user.name, email: session.user.email, image: session.user.image ?? null }
      : null,
    scopes: connectScopeDefinitions(scopes).map((def) => ({
      id: def.id,
      label: def.label,
      description: def.description,
      required: Boolean(def.required),
      // Hide credential scopes the user cannot actually grant yet.
      available:
        !def.requiresCredential ||
        credentials[def.requiresCredential] === true ||
        def.requiresCredential === "qwksearch",
    })),
    credentials,
    scope: formatConnectScopes(scopes),
  });
}

export async function POST(request: Request) {
  // A cross-site form post would carry the attacker's Origin; the consent
  // page posts from this one. (Session cookies are SameSite=Lax as well.)
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: "forbidden_origin" }, { status: 403 });
  }

  const form = await request.formData();
  const field = (name: string) => {
    const value = form.get(name);
    return typeof value === "string" ? value : "";
  };
  const redirectUri = field("redirect_uri");
  const state = field("state");
  const challenge = field("code_challenge");
  const method = field("code_challenge_method") || "S256";
  const requested = parseConnectScopes(field("scope") || null);

  // Never redirect to a URI that isn't allowlisted — answer here instead.
  if (!resolveConnectClient(redirectUri)) {
    return NextResponse.json({ error: "invalid_redirect_uri" }, { status: 400 });
  }
  const back = (params: Record<string, string>) =>
    NextResponse.redirect(withQuery(redirectUri, { ...params, state }), 303);

  if (field("decision") !== "approve") return back({ error: "access_denied" });
  if (method !== "S256" || !isValidPkceValue(challenge)) return back({ error: "invalid_request" });

  const session = await getSession();
  if (!session?.user?.id) return back({ error: "login_required" });

  const secret = connectSecret();
  if (!secret) {
    console.error("[connect] BETTER_AUTH_SECRET is not set; cannot issue codes");
    return back({ error: "server_error" });
  }

  const approvedFields = form.getAll("scope_grant").map(String);
  const granted = resolveGrantedScopes(requested, approvedFields);
  const code = await signConnectCode(
    {
      uid: session.user.id,
      redirectUri,
      challenge,
      scope: formatConnectScopes(granted),
    },
    secret,
  );
  return back({ code });
}
