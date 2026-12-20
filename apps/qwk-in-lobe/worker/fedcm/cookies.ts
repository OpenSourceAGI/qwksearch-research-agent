/**
 * FedCM session cookie.
 *
 * The app's visitor cookie (`lobe_uid`) stays `SameSite=Lax` so ordinary
 * cross-site requests cannot ride it. FedCM accounts / assertion / disconnect
 * are credentialed cross-site requests, so they need a second cookie with
 * `SameSite=None; Secure`. That cookie carries the same user id the rest of
 * the Worker already uses (`guest_<32 hex>`, or `qwk-local-user` in shared
 * mode). It is HttpOnly.
 *
 * `SameSite=None` requires `Secure`. Chrome treats `http://localhost` as a
 * secure context and will store a Secure cookie there; any other plain-HTTP
 * host will drop it, which is why production `APP_URL` is HTTPS.
 */

import { isVisitorId } from '../users/visitor';

export const FEDCM_COOKIE = 'lobe_fedcm';

/** Same lifetime as the visitor cookie: 400 days. */
export const FEDCM_COOKIE_MAX_AGE = 400 * 24 * 60 * 60;

/** Shared-user deployments still need a FedCM session; this is that id. */
export const SHARED_FEDCM_USER_ID = 'qwk-local-user';

export const isFedcmAccountId = (value: unknown): value is string =>
  isVisitorId(value) || value === SHARED_FEDCM_USER_ID;

export const readFedcmAccountId = (cookieHeader: string | null | undefined): string | undefined => {
  if (!cookieHeader) return undefined;

  for (const part of cookieHeader.split(';')) {
    const separator = part.indexOf('=');
    if (separator === -1) continue;
    if (part.slice(0, separator).trim() !== FEDCM_COOKIE) continue;

    const value = part.slice(separator + 1).trim();
    if (isFedcmAccountId(value)) return value;
  }

  return undefined;
};

export const buildFedcmCookie = (accountId: string): string =>
  [
    `${FEDCM_COOKIE}=${accountId}`,
    'Path=/',
    `Max-Age=${FEDCM_COOKIE_MAX_AGE}`,
    'HttpOnly',
    'Secure',
    'SameSite=None',
  ].join('; ');

export const clearFedcmCookie = (): string =>
  [`${FEDCM_COOKIE}=`, 'Path=/', 'Max-Age=0', 'HttpOnly', 'Secure', 'SameSite=None'].join('; ');

export interface ResolvedFedcmSession {
  accountId: string;
  /** Present when the response must mint or refresh the FedCM cookie. */
  setCookie?: string;
}

/**
 * Bind the FedCM session to the request's app user. Cross-site FedCM calls
 * will not carry `lobe_uid` (`SameSite=Lax`), so the None cookie is the one
 * those endpoints read.
 */
export const resolveFedcmSession = (
  request: Request,
  accountId: string | undefined,
): ResolvedFedcmSession | undefined => {
  if (!accountId || !isFedcmAccountId(accountId)) {
    const existing = readFedcmAccountId(request.headers.get('cookie'));
    return existing ? { accountId: existing } : undefined;
  }

  const existing = readFedcmAccountId(request.headers.get('cookie'));
  if (existing === accountId) return { accountId };

  return { accountId, setCookie: buildFedcmCookie(accountId) };
};

export const withSetCookie = (response: Response, setCookie: string | undefined): Response => {
  if (!setCookie) return response;
  if (response.status === 101) return response;

  const copy = new Response(response.body, response);
  copy.headers.append('set-cookie', setCookie);
  return copy;
};

export const withSetLogin = (
  response: Response,
  status: 'logged-in' | 'logged-out',
): Response => {
  if (response.status === 101) return response;

  const copy = new Response(response.body, response);
  copy.headers.set('Set-Login', status);
  return copy;
};
