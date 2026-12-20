/**
 * Relying-party registry.
 *
 * Each RP gets a `client_id` and the origins allowed to complete assertion /
 * disconnect. Seed from env; never hardcode secrets.
 *
 * - `FEDCM_RP_CLIENTS` — JSON array of `{ client_id, origins, name?,
 *   privacy_policy_url?, terms_of_service_url? }`. Public; no secrets.
 * - `FEDCM_RP_CLIENT_SECRETS` — JSON object `{ "<client_id>": "<secret>" }`
 *   for confidential token exchange. Optional: public clients redeem a code
 *   with `client_id` + `nonce` only.
 * - `FEDCM_FIRST_PARTY_CLIENT_ID` — client id for this site itself. Defaults
 *   to `qwksearch`, with origin = `APP_URL`.
 */

import { getIdpOrigin } from './origin';

export interface FedcmClient {
  clientId: string;
  name: string;
  origins: string[];
  privacyPolicyUrl: string;
  termsOfServiceUrl: string;
}

interface RawClient {
  client_id?: unknown;
  name?: unknown;
  origins?: unknown;
  privacy_policy_url?: unknown;
  terms_of_service_url?: unknown;
}

const asOrigin = (value: unknown): string | undefined => {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  try {
    return new URL(value).origin;
  } catch {
    return undefined;
  }
};

const defaultLegalUrl = (origin: string) => `${origin}/legal/privacy`;

const firstPartyClient = (): FedcmClient => {
  const origin = getIdpOrigin();
  const clientId = process.env.FEDCM_FIRST_PARTY_CLIENT_ID?.trim() || 'qwksearch';
  return {
    clientId,
    name: 'QwkSearch',
    origins: [origin],
    privacyPolicyUrl: defaultLegalUrl(origin),
    termsOfServiceUrl: defaultLegalUrl(origin),
  };
};

const parseClientsJson = (raw: string | undefined): RawClient[] => {
  if (!raw?.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as RawClient[]) : [];
  } catch {
    console.error('[fedcm] FEDCM_RP_CLIENTS is not valid JSON; ignoring it');
    return [];
  }
};

const toClient = (raw: RawClient, fallbackOrigin: string): FedcmClient | undefined => {
  if (typeof raw.client_id !== 'string' || !raw.client_id.trim()) return undefined;
  const origins = Array.isArray(raw.origins)
    ? raw.origins.map(asOrigin).filter((origin): origin is string => !!origin)
    : [];
  if (origins.length === 0) return undefined;

  return {
    clientId: raw.client_id.trim(),
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : raw.client_id.trim(),
    origins,
    privacyPolicyUrl:
      typeof raw.privacy_policy_url === 'string' && raw.privacy_policy_url.trim()
        ? raw.privacy_policy_url.trim()
        : defaultLegalUrl(fallbackOrigin),
    termsOfServiceUrl:
      typeof raw.terms_of_service_url === 'string' && raw.terms_of_service_url.trim()
        ? raw.terms_of_service_url.trim()
        : defaultLegalUrl(fallbackOrigin),
  };
};

export const listFedcmClients = (): FedcmClient[] => {
  const origin = getIdpOrigin();
  const seeded = parseClientsJson(process.env.FEDCM_RP_CLIENTS)
    .map((raw) => toClient(raw, origin))
    .filter((client): client is FedcmClient => !!client);

  const firstParty = firstPartyClient();
  const withoutDup = seeded.filter((client) => client.clientId !== firstParty.clientId);
  return [firstParty, ...withoutDup];
};

export const getFedcmClient = (clientId: string | null | undefined): FedcmClient | undefined => {
  if (!clientId) return undefined;
  return listFedcmClients().find((client) => client.clientId === clientId);
};

export const originAllowed = (client: FedcmClient, originHeader: string | null): boolean => {
  if (!originHeader) return false;
  let origin: string;
  try {
    origin = new URL(originHeader).origin;
  } catch {
    return false;
  }
  return client.origins.includes(origin);
};

export const getClientSecret = (clientId: string): string | undefined => {
  const raw = process.env.FEDCM_RP_CLIENT_SECRETS?.trim();
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return undefined;
    const value = (parsed as Record<string, unknown>)[clientId];
    return typeof value === 'string' && value ? value : undefined;
  } catch {
    console.error('[fedcm] FEDCM_RP_CLIENT_SECRETS is not valid JSON; ignoring it');
    return undefined;
  }
};
