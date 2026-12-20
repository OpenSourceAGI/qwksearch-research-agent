/**
 * Public IdP origin for FedCM URLs.
 *
 * Never invent a host: every absolute URL in the well-known file, the config
 * file and account pictures is derived from `APP_URL` (the Worker's configured
 * public origin). Production sets `APP_URL=https://qwksearch.com` in
 * `wrangler.jsonc`. Local wrangler uses `http://localhost:8787`.
 *
 * FedCM itself requires a secure context. `http://localhost` counts; any other
 * `http:` origin is reported so operators can see why Chrome will refuse it.
 */

const stripTrailingSlash = (value: string) => value.replace(/\/+$/, '');

export const getConfiguredAppUrl = (): string => {
  const raw = process.env.APP_URL?.trim();
  if (raw) return stripTrailingSlash(raw);

  const port = process.env.PORT || '8787';
  return `http://localhost:${port}`;
};

export const getIdpOrigin = (): string => new URL(getConfiguredAppUrl()).origin;

export const isHttpsReadyOrigin = (origin = getIdpOrigin()): boolean => {
  const url = new URL(origin);
  if (url.protocol === 'https:') return true;
  return url.hostname === 'localhost' || url.hostname === '127.0.0.1';
};

/** Registrable-domain well-known URL. Chrome fetches this on the eTLD+1. */
export const getWellKnownUrl = (origin = getIdpOrigin()): string =>
  `${origin}/.well-known/web-identity`;

export const fedcmUrl = (path: string, origin = getIdpOrigin()): string =>
  `${origin}${path.startsWith('/') ? path : `/${path}`}`;
