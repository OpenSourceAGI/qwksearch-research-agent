/**
 * FedCM identity-provider routes for the LobeHub Worker.
 *
 * Mounted before the SPA catch-all so `/.well-known/web-identity` and
 * `/fedcm.json` never fall through to HTML.
 */
import { Hono } from 'hono';

import { loadAccountProfile, toFedcmAccount } from './accounts';
import { getClientSecret, getFedcmClient, listFedcmClients, originAllowed } from './clients';
import {
  clearFedcmCookie,
  readFedcmAccountId,
  withSetCookie,
  withSetLogin,
} from './cookies';
import {
  hasWebIdentityDest,
  json,
  preflight,
  randomToken,
  readForm,
  readNonce,
  withCors,
} from './http';
import { renderLoginPage, renderRpDemoPage } from './loginPage';
import { fedcmUrl, getIdpOrigin, getWellKnownUrl } from './origin';
import { FEDCM_RP_SDK_SOURCE } from './rp-sdk';
import {
  approveClient,
  AUTH_CODE_TTL_SECONDS,
  putAuthCode,
  revokeClient,
  takeAuthCode,
} from './store';

export const fedcmApp = new Hono();

const unauthorizedAccounts = () => json({ accounts: [] }, { status: 401 });

const requireWebIdentity = (request: Request): Response | undefined => {
  if (hasWebIdentityDest(request)) return undefined;
  return json({ error: 'invalid_request', message: 'Sec-Fetch-Dest must be webidentity' }, { status: 400 });
};

fedcmApp.get('/.well-known/web-identity', () => {
  const origin = getIdpOrigin();
  return json({
    provider_urls: [fedcmUrl('/fedcm.json', origin)],
    accounts_endpoint: fedcmUrl('/fedcm/accounts', origin),
    login_url: fedcmUrl('/fedcm/login', origin),
  });
});

fedcmApp.get('/fedcm.json', () => {
  const origin = getIdpOrigin();
  return json({
    accounts_endpoint: fedcmUrl('/fedcm/accounts', origin),
    id_assertion_endpoint: fedcmUrl('/fedcm/assertion', origin),
    login_url: fedcmUrl('/fedcm/login', origin),
    client_metadata_endpoint: fedcmUrl('/fedcm/client-metadata', origin),
    disconnect_endpoint: fedcmUrl('/fedcm/disconnect', origin),
    branding: {
      background_color: '#111111',
      color: '#ffffff',
      icons: [{ url: fedcmUrl('/app-icons/icon-192x192.png', origin), size: 192 }],
    },
  });
});

fedcmApp.get('/fedcm/accounts', async (c) => {
  const rejected = requireWebIdentity(c.req.raw);
  if (rejected) return rejected;

  const accountId = readFedcmAccountId(c.req.header('cookie'));
  if (!accountId) return unauthorizedAccounts();

  const profile = await loadAccountProfile(accountId);
  const account = await toFedcmAccount(accountId, profile);
  return json({ accounts: [account] });
});

fedcmApp.options('/fedcm/assertion', (c) => {
  const origin = c.req.header('origin');
  if (!origin) return json({ error: 'invalid_request' }, { status: 400 });
  return preflight(new URL(origin).origin);
});

fedcmApp.post('/fedcm/assertion', async (c) => {
  const rejected = requireWebIdentity(c.req.raw);
  if (rejected) return rejected;

  const form = await readForm(c.req.raw);
  const clientId = form.get('client_id');
  const accountId = form.get('account_id');
  const nonce = readNonce(form);
  const client = getFedcmClient(clientId);
  const requestOrigin = c.req.header('origin');

  if (!client || !originAllowed(client, requestOrigin ?? null)) {
    return json(
      { error: { code: 'unauthorized_client' } },
      { status: 403 },
    );
  }

  const corsOrigin = new URL(requestOrigin!).origin;
  const sessionAccount = readFedcmAccountId(c.req.header('cookie'));
  if (!sessionAccount) {
    return withCors(json({ error: { code: 'access_denied' } }, { status: 401 }), corsOrigin);
  }
  if (!accountId || accountId !== sessionAccount) {
    return withCors(json({ error: { code: 'access_denied' } }, { status: 403 }), corsOrigin);
  }
  if (!nonce) {
    return withCors(json({ error: { code: 'invalid_request' } }, { status: 400 }), corsOrigin);
  }

  const code = randomToken();
  await putAuthCode(code, {
    accountId: sessionAccount,
    clientId: client.clientId,
    nonce,
    origin: corsOrigin,
    exp: Math.floor(Date.now() / 1000) + AUTH_CODE_TTL_SECONDS,
  });
  await approveClient(sessionAccount, client.clientId);

  return withCors(json({ token: code }), corsOrigin);
});

fedcmApp.get('/fedcm/client-metadata', (c) => {
  const client = getFedcmClient(c.req.query('client_id'));
  const requestOrigin = c.req.header('origin');
  if (!client) return json({ error: 'unauthorized_client' }, { status: 404 });
  if (requestOrigin && !originAllowed(client, requestOrigin)) {
    return json({ error: 'unauthorized_client' }, { status: 403 });
  }

  const response = json({
    privacy_policy_url: client.privacyPolicyUrl,
    terms_of_service_url: client.termsOfServiceUrl,
  });
  return requestOrigin ? withCors(response, new URL(requestOrigin).origin) : response;
});

fedcmApp.options('/fedcm/disconnect', (c) => {
  const origin = c.req.header('origin');
  if (!origin) return json({ error: 'invalid_request' }, { status: 400 });
  return preflight(new URL(origin).origin);
});

fedcmApp.post('/fedcm/disconnect', async (c) => {
  const rejected = requireWebIdentity(c.req.raw);
  if (rejected) return rejected;

  const form = await readForm(c.req.raw);
  const client = getFedcmClient(form.get('client_id'));
  const requestOrigin = c.req.header('origin');
  if (!client || !originAllowed(client, requestOrigin ?? null)) {
    return json({ error: { code: 'unauthorized_client' } }, { status: 403 });
  }

  const corsOrigin = new URL(requestOrigin!).origin;
  const sessionAccount = readFedcmAccountId(c.req.header('cookie'));
  const hint = form.get('account_hint');
  if (!sessionAccount) {
    return withCors(json({ error: { code: 'access_denied' } }, { status: 401 }), corsOrigin);
  }
  if (hint && hint !== sessionAccount && hint !== '*') {
    return withCors(json({ error: { code: 'access_denied' } }, { status: 403 }), corsOrigin);
  }

  await revokeClient(sessionAccount, client.clientId);
  return withCors(json({ account_id: sessionAccount }), corsOrigin);
});

fedcmApp.post('/fedcm/token', async (c) => {
  const form = await readForm(c.req.raw);
  if ((form.get('grant_type') || 'authorization_code') !== 'authorization_code') {
    return json({ error: 'unsupported_grant_type' }, { status: 400 });
  }

  const code = form.get('code')?.trim();
  const clientId = form.get('client_id')?.trim();
  const nonce = form.get('nonce')?.trim();
  if (!code || !clientId || !nonce) {
    return json({ error: 'invalid_request' }, { status: 400 });
  }

  const client = getFedcmClient(clientId);
  if (!client) return json({ error: 'unauthorized_client' }, { status: 403 });

  const expectedSecret = getClientSecret(clientId);
  if (expectedSecret && form.get('client_secret') !== expectedSecret) {
    return json({ error: 'invalid_client' }, { status: 401 });
  }

  const payload = await takeAuthCode(code);
  if (!payload || payload.clientId !== clientId || payload.nonce !== nonce) {
    return json({ error: 'invalid_grant' }, { status: 400 });
  }

  const profile = await loadAccountProfile(payload.accountId);
  const user = await toFedcmAccount(payload.accountId, profile);
  return json({
    access_token: randomToken(),
    token_type: 'Bearer',
    expires_in: 3600,
    nonce: payload.nonce,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      picture: user.picture,
    },
  });
});

fedcmApp.get('/fedcm/login', (c) => {
  const signedIn = !!readFedcmAccountId(c.req.header('cookie'));
  const response = new Response(renderLoginPage(signedIn), {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
  });
  return signedIn ? withSetLogin(response, 'logged-in') : response;
});

fedcmApp.get('/fedcm/rp.js', () => {
  return new Response(FEDCM_RP_SDK_SOURCE, {
    headers: {
      'cache-control': 'public, max-age=300',
      'content-type': 'text/javascript; charset=utf-8',
    },
  });
});

fedcmApp.get('/fedcm/rp-demo', () => {
  const clientId = process.env.FEDCM_FIRST_PARTY_CLIENT_ID?.trim() || 'qwksearch';
  return new Response(renderRpDemoPage(clientId), {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
  });
});

const logoutResponse = () => {
  const response = json({ ok: true, status: 'logged-out' });
  return withSetLogin(withSetCookie(response, clearFedcmCookie()), 'logged-out');
};

fedcmApp.post('/fedcm/logout', () => logoutResponse());
fedcmApp.get('/fedcm/logout', () => logoutResponse());

fedcmApp.get('/fedcm/clients', () =>
  json({
    origin: getIdpOrigin(),
    well_known: getWellKnownUrl(),
    clients: listFedcmClients().map((client) => ({
      client_id: client.clientId,
      name: client.name,
      origins: client.origins,
    })),
  }),
);
