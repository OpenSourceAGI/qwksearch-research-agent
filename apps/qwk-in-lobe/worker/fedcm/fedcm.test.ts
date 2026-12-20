// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  env: undefined as Record<string, unknown> | undefined,
}));

vi.mock('../cf/env', () => ({ getCfEnv: () => mocks.env }));

const { fedcmApp } = await import('./app');
const { buildFedcmCookie, FEDCM_COOKIE, readFedcmAccountId, resolveFedcmSession } = await import(
  './cookies'
);
const { listFedcmClients, originAllowed, getFedcmClient } = await import('./clients');
const { getIdpOrigin, isHttpsReadyOrigin } = await import('./origin');
const { redeemFedcmCode } = await import('./rp-backend');
const { FEDCM_RP_SDK_SOURCE } = await import('./rp-sdk');
const { __resetFedcmStore } = await import('./store');
const { readNonce } = await import('./http');

const ACCOUNT = `guest_${'ab'.repeat(16)}`;
const ORIGIN = 'https://qwksearch.com';
const RP_ORIGIN = 'https://rp.example';
const CLIENT_ID = 'partner-app';

const call = (path: string, init: RequestInit = {}) =>
  fedcmApp.fetch(new Request(`${ORIGIN}${path}`, init));

const tokenFetch: typeof fetch = async (input, init) =>
  Promise.resolve(fedcmApp.fetch(new Request(String(input), init)));

const withAccount = (init: RequestInit = {}): RequestInit => ({
  ...init,
  headers: {
    cookie: `${FEDCM_COOKIE}=${ACCOUNT}`,
    'sec-fetch-dest': 'webidentity',
    ...(init.headers || {}),
  },
});

describe('FedCM IdP', () => {
  beforeEach(() => {
    process.env.APP_URL = ORIGIN;
    process.env.FEDCM_RP_CLIENTS = JSON.stringify([
      {
        client_id: CLIENT_ID,
        name: 'Partner',
        origins: [RP_ORIGIN],
        privacy_policy_url: 'https://rp.example/privacy',
        terms_of_service_url: 'https://rp.example/terms',
      },
    ]);
    delete process.env.FEDCM_RP_CLIENT_SECRETS;
    delete process.env.FEDCM_FIRST_PARTY_CLIENT_ID;
    mocks.env = undefined;
    __resetFedcmStore();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('derives every public URL from APP_URL', async () => {
    expect(getIdpOrigin()).toBe(ORIGIN);
    expect(isHttpsReadyOrigin()).toBe(true);

    const wellKnown = await call('/.well-known/web-identity');
    expect(wellKnown.status).toBe(200);
    expect(await wellKnown.json()).toEqual({
      provider_urls: [`${ORIGIN}/fedcm.json`],
      accounts_endpoint: `${ORIGIN}/fedcm/accounts`,
      login_url: `${ORIGIN}/fedcm/login`,
    });

    const config = await call('/fedcm.json');
    expect(await config.json()).toMatchObject({
      accounts_endpoint: `${ORIGIN}/fedcm/accounts`,
      id_assertion_endpoint: `${ORIGIN}/fedcm/assertion`,
      login_url: `${ORIGIN}/fedcm/login`,
      client_metadata_endpoint: `${ORIGIN}/fedcm/client-metadata`,
      disconnect_endpoint: `${ORIGIN}/fedcm/disconnect`,
    });
  });

  it('issues a SameSite=None Secure FedCM session cookie', () => {
    const cookie = buildFedcmCookie(ACCOUNT);
    expect(cookie).toContain('SameSite=None');
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('HttpOnly');
    expect(readFedcmAccountId(`lobe_uid=${ACCOUNT}; ${FEDCM_COOKIE}=${ACCOUNT}`)).toBe(ACCOUNT);

    const minted = resolveFedcmSession(new Request(`${ORIGIN}/`), ACCOUNT);
    expect(minted?.setCookie).toBe(cookie);
  });

  it('returns 401 from accounts when the FedCM session cookie is missing', async () => {
    const response = await call('/fedcm/accounts', {
      headers: { 'sec-fetch-dest': 'webidentity' },
    });
    expect(response.status).toBe(401);
  });

  it('rejects accounts requests that lack Sec-Fetch-Dest: webidentity', async () => {
    const response = await call('/fedcm/accounts', {
      headers: { cookie: `${FEDCM_COOKIE}=${ACCOUNT}` },
    });
    expect(response.status).toBe(400);
  });

  it('returns the signed-in account as JSON', async () => {
    const response = await call('/fedcm/accounts', withAccount());
    expect(response.status).toBe(200);
    const body = (await response.json()) as { accounts: Array<Record<string, string>> };
    expect(body.accounts).toHaveLength(1);
    expect(body.accounts[0]).toMatchObject({
      id: ACCOUNT,
      name: 'QwkSearch user',
      email: `${ACCOUNT}@guest.qwksearch.com`,
      picture: `${ORIGIN}/app-icons/icon-192x192.png`,
    });
  });

  it('rejects assertion when Origin is not registered for the client', async () => {
    const response = await call(
      '/fedcm/assertion',
      withAccount({
        method: 'POST',
        headers: {
          cookie: `${FEDCM_COOKIE}=${ACCOUNT}`,
          origin: 'https://evil.example',
          'content-type': 'application/x-www-form-urlencoded',
          'sec-fetch-dest': 'webidentity',
        },
        body: `client_id=${CLIENT_ID}&account_id=${ACCOUNT}&nonce=n-1`,
      }),
    );
    expect(response.status).toBe(403);
  });

  it('issues an authorization code and redeems it with the nonce', async () => {
    const assertion = await call(
      '/fedcm/assertion',
      withAccount({
        method: 'POST',
        headers: {
          cookie: `${FEDCM_COOKIE}=${ACCOUNT}`,
          origin: RP_ORIGIN,
          'content-type': 'application/x-www-form-urlencoded',
          'sec-fetch-dest': 'webidentity',
        },
        body: `client_id=${CLIENT_ID}&account_id=${ACCOUNT}&params=${encodeURIComponent(JSON.stringify({ nonce: 'n-42' }))}`,
      }),
    );
    expect(assertion.status).toBe(200);
    expect(assertion.headers.get('access-control-allow-origin')).toBe(RP_ORIGIN);
    expect(assertion.headers.get('access-control-allow-credentials')).toBe('true');
    const { token } = (await assertion.json()) as { token: string };
    expect(token).toBeTruthy();

    const redeemed = await redeemFedcmCode({
      tokenEndpoint: `${ORIGIN}/fedcm/token`,
      code: token,
      clientId: CLIENT_ID,
      nonce: 'n-42',
      fetchImpl: tokenFetch,
    });
    expect(redeemed.nonce).toBe('n-42');
    expect(redeemed.user.id).toBe(ACCOUNT);

    const replay = await call('/fedcm/token', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        code: token,
        client_id: CLIENT_ID,
        nonce: 'n-42',
      }),
    });
    expect(replay.status).toBe(400);
  });

  it('rejects a token exchange whose nonce does not match', async () => {
    const assertion = await call(
      '/fedcm/assertion',
      withAccount({
        method: 'POST',
        headers: {
          cookie: `${FEDCM_COOKIE}=${ACCOUNT}`,
          origin: RP_ORIGIN,
          'content-type': 'application/x-www-form-urlencoded',
          'sec-fetch-dest': 'webidentity',
        },
        body: `client_id=${CLIENT_ID}&account_id=${ACCOUNT}&nonce=good`,
      }),
    );
    const { token } = (await assertion.json()) as { token: string };

    await expect(
      redeemFedcmCode({
        tokenEndpoint: `${ORIGIN}/fedcm/token`,
        code: token,
        clientId: CLIENT_ID,
        nonce: 'wrong',
        fetchImpl: tokenFetch,
      }),
    ).rejects.toThrow(/invalid_grant|nonce/i);
  });

  it('returns client metadata only for a registered client', async () => {
    const ok = await call(`/fedcm/client-metadata?client_id=${CLIENT_ID}`, {
      headers: { origin: RP_ORIGIN },
    });
    expect(await ok.json()).toEqual({
      privacy_policy_url: 'https://rp.example/privacy',
      terms_of_service_url: 'https://rp.example/terms',
    });

    const bad = await call(`/fedcm/client-metadata?client_id=${CLIENT_ID}`, {
      headers: { origin: 'https://evil.example' },
    });
    expect(bad.status).toBe(403);
  });

  it('disconnects a registered relying party', async () => {
    await call(
      '/fedcm/assertion',
      withAccount({
        method: 'POST',
        headers: {
          cookie: `${FEDCM_COOKIE}=${ACCOUNT}`,
          origin: RP_ORIGIN,
          'content-type': 'application/x-www-form-urlencoded',
          'sec-fetch-dest': 'webidentity',
        },
        body: `client_id=${CLIENT_ID}&account_id=${ACCOUNT}&nonce=n-1`,
      }),
    );

    const disconnected = await call(
      '/fedcm/disconnect',
      withAccount({
        method: 'POST',
        headers: {
          cookie: `${FEDCM_COOKIE}=${ACCOUNT}`,
          origin: RP_ORIGIN,
          'content-type': 'application/x-www-form-urlencoded',
          'sec-fetch-dest': 'webidentity',
        },
        body: `client_id=${CLIENT_ID}&account_hint=${ACCOUNT}`,
      }),
    );
    expect(disconnected.status).toBe(200);
    expect(await disconnected.json()).toEqual({ account_id: ACCOUNT });
  });

  it('sets Set-Login logged-out and clears the FedCM cookie on logout', async () => {
    const response = await call('/fedcm/logout', {
      method: 'POST',
      headers: { cookie: `${FEDCM_COOKIE}=${ACCOUNT}` },
    });
    expect(response.headers.get('Set-Login')).toBe('logged-out');
    expect(response.headers.get('set-cookie')).toContain(`${FEDCM_COOKIE}=`);
    expect(response.headers.get('set-cookie')).toContain('Max-Age=0');
    expect(response.headers.get('set-cookie')).toContain('SameSite=None');
  });

  it('seeds the first-party client from APP_URL and env registry', () => {
    const clients = listFedcmClients();
    expect(clients[0]).toMatchObject({ clientId: 'qwksearch', origins: [ORIGIN] });
    expect(getFedcmClient(CLIENT_ID)?.origins).toEqual([RP_ORIGIN]);
    expect(originAllowed(getFedcmClient(CLIENT_ID)!, RP_ORIGIN)).toBe(true);
    expect(originAllowed(getFedcmClient(CLIENT_ID)!, 'https://evil.example')).toBe(false);
  });

  it('parses Chrome params nonce payloads', () => {
    const form = new URLSearchParams();
    form.set('params', JSON.stringify({ nonce: 'abc' }));
    expect(readNonce(form)).toBe('abc');
  });

  it('ships an RP SDK that wraps navigator.credentials.get', async () => {
    expect(FEDCM_RP_SDK_SOURCE).toContain('navigator.credentials.get');
    expect(FEDCM_RP_SDK_SOURCE).toContain('configURL');
    expect(FEDCM_RP_SDK_SOURCE).toContain('clientId');
    expect(FEDCM_RP_SDK_SOURCE).toContain('nonce');

    const response = await call('/fedcm/rp.js');
    expect(response.headers.get('content-type')).toContain('javascript');
    expect(await response.text()).toContain('QwkSearchFedCM');
  });
});
