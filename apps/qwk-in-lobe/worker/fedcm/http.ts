/** Shared FedCM HTTP helpers: JSON, CSRF header, CORS, form bodies. */

export const WEBIDENTITY = 'webidentity';

export const json = (body: unknown, init: ResponseInit = {}): Response => {
  const headers = new Headers(init.headers);
  if (!headers.has('content-type')) {
    headers.set('content-type', 'application/json; charset=utf-8');
  }
  headers.set('cache-control', 'no-store');
  return new Response(JSON.stringify(body), { ...init, headers });
};

export const hasWebIdentityDest = (request: Request): boolean =>
  request.headers.get('sec-fetch-dest') === WEBIDENTITY;

export const corsHeaders = (origin: string): HeadersInit => ({
  'access-control-allow-credentials': 'true',
  'access-control-allow-origin': origin,
  vary: 'Origin',
});

export const withCors = (response: Response, origin: string): Response => {
  const copy = new Response(response.body, response);
  for (const [key, value] of Object.entries(corsHeaders(origin))) {
    copy.headers.set(key, value);
  }
  return copy;
};

export const preflight = (origin: string): Response =>
  new Response(null, {
    headers: {
      ...corsHeaders(origin),
      'access-control-allow-headers': 'content-type',
      'access-control-allow-methods': 'GET, POST, OPTIONS',
      'access-control-max-age': '600',
    },
    status: 204,
  });

export const readForm = async (request: Request): Promise<URLSearchParams> => {
  const contentType = request.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const body = (await request.json()) as Record<string, unknown>;
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(body)) {
      if (value == null) continue;
      params.set(key, typeof value === 'string' ? value : JSON.stringify(value));
    }
    return params;
  }

  const text = await request.text();
  return new URLSearchParams(text);
};

/**
 * Chrome serializes `params` as JSON then percent-encodes it. Some callers
 * also send a top-level `nonce`. Accept both.
 */
export const readNonce = (form: URLSearchParams): string | undefined => {
  const direct = form.get('nonce')?.trim();
  if (direct) return direct;

  const raw = form.get('params');
  if (!raw) return undefined;

  const tryParse = (value: string): unknown => {
    try {
      return JSON.parse(value);
    } catch {
      return undefined;
    }
  };

  let parsed: unknown = tryParse(raw);
  if (typeof parsed === 'string') parsed = tryParse(parsed);
  if (!parsed || typeof parsed !== 'object') return undefined;
  const nonce = (parsed as { nonce?: unknown }).nonce;
  return typeof nonce === 'string' && nonce.trim() ? nonce.trim() : undefined;
};

export const randomToken = (bytes = 32): string => {
  const buffer = crypto.getRandomValues(new Uint8Array(bytes));
  return Array.from(buffer, (byte) => byte.toString(16).padStart(2, '0')).join('');
};
