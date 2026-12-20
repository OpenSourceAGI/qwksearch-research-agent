// @vitest-environment node
import { describe, expect, it } from 'vitest';

import {
  buildFedcmCookie,
  clearFedcmCookie,
  FEDCM_COOKIE,
  readFedcmAccountId,
  resolveFedcmSession,
  withSetLogin,
} from './cookies';

const ID = `guest_${'cd'.repeat(16)}`;

describe('FedCM cookies', () => {
  it('builds a credentialed cross-site cookie', () => {
    const cookie = buildFedcmCookie(ID);
    expect(cookie.startsWith(`${FEDCM_COOKIE}=${ID}`)).toBe(true);
    expect(cookie).toContain('SameSite=None');
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('HttpOnly');
  });

  it('reads only well-formed account ids', () => {
    expect(readFedcmAccountId(`${FEDCM_COOKIE}=${ID}`)).toBe(ID);
    expect(readFedcmAccountId(`${FEDCM_COOKIE}=qwk-local-user`)).toBe('qwk-local-user');
    expect(readFedcmAccountId(`${FEDCM_COOKIE}=not-a-user`)).toBeUndefined();
  });

  it('mints the cookie when the request has none', () => {
    const resolved = resolveFedcmSession(new Request('https://qwksearch.com/'), ID);
    expect(resolved).toEqual({ accountId: ID, setCookie: buildFedcmCookie(ID) });
  });

  it('clears the cookie on logout', () => {
    expect(clearFedcmCookie()).toContain('Max-Age=0');
    expect(clearFedcmCookie()).toContain('SameSite=None');
  });

  it('sets the Login Status header', () => {
    const loggedIn = withSetLogin(new Response('ok'), 'logged-in');
    expect(loggedIn.headers.get('Set-Login')).toBe('logged-in');
    const loggedOut = withSetLogin(new Response('ok'), 'logged-out');
    expect(loggedOut.headers.get('Set-Login')).toBe('logged-out');
  });
});
