/**
 * Short-lived FedCM state: authorization codes and RP grants.
 *
 * Production uses the Worker `KV` binding. Tests and any isolate without KV
 * fall back to process memory, which is enough for a single-request exchange
 * and for vitest.
 */

import { getCfEnv } from '../cf/env';

export interface FedcmAuthCode {
  accountId: string;
  clientId: string;
  exp: number;
  nonce: string;
  origin: string;
}

const CODE_TTL_SECONDS = 60;
const GRANT_TTL_SECONDS = 400 * 24 * 60 * 60;

const memory = new Map<string, { exp: number; value: string }>();

const nowSeconds = () => Math.floor(Date.now() / 1000);

const memoryGet = (key: string): string | undefined => {
  const entry = memory.get(key);
  if (!entry) return undefined;
  if (entry.exp <= nowSeconds()) {
    memory.delete(key);
    return undefined;
  }
  return entry.value;
};

const memorySet = (key: string, value: string, ttlSeconds: number) => {
  memory.set(key, { exp: nowSeconds() + ttlSeconds, value });
};

const memoryDelete = (key: string) => {
  memory.delete(key);
};

const kv = () => getCfEnv()?.KV;

export const putAuthCode = async (code: string, payload: FedcmAuthCode): Promise<void> => {
  const key = `fedcm:code:${code}`;
  const value = JSON.stringify(payload);
  const binding = kv();
  if (binding) {
    await binding.put(key, value, { expirationTtl: CODE_TTL_SECONDS });
    return;
  }
  memorySet(key, value, CODE_TTL_SECONDS);
};

export const takeAuthCode = async (code: string): Promise<FedcmAuthCode | undefined> => {
  const key = `fedcm:code:${code}`;
  const binding = kv();
  const raw = binding ? await binding.get(key) : memoryGet(key);
  if (!raw) return undefined;
  if (binding) await binding.delete(key);
  else memoryDelete(key);

  try {
    const parsed = JSON.parse(raw) as FedcmAuthCode;
    if (parsed.exp <= nowSeconds()) return undefined;
    return parsed;
  } catch {
    return undefined;
  }
};

const grantKey = (accountId: string) => `fedcm:grants:${accountId}`;

export const listApprovedClients = async (accountId: string): Promise<string[]> => {
  const binding = kv();
  const raw = binding ? await binding.get(grantKey(accountId)) : memoryGet(grantKey(accountId));
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
};

export const approveClient = async (accountId: string, clientId: string): Promise<void> => {
  const current = new Set(await listApprovedClients(accountId));
  current.add(clientId);
  const value = JSON.stringify([...current]);
  const binding = kv();
  if (binding) await binding.put(grantKey(accountId), value, { expirationTtl: GRANT_TTL_SECONDS });
  else memorySet(grantKey(accountId), value, GRANT_TTL_SECONDS);
};

export const revokeClient = async (accountId: string, clientId: string): Promise<void> => {
  const next = (await listApprovedClients(accountId)).filter((id) => id !== clientId);
  const binding = kv();
  if (next.length === 0) {
    if (binding) await binding.delete(grantKey(accountId));
    else memoryDelete(grantKey(accountId));
    return;
  }
  const value = JSON.stringify(next);
  if (binding) await binding.put(grantKey(accountId), value, { expirationTtl: GRANT_TTL_SECONDS });
  else memorySet(grantKey(accountId), value, GRANT_TTL_SECONDS);
};

/** Test hook. */
export const __resetFedcmStore = () => {
  memory.clear();
};

export const AUTH_CODE_TTL_SECONDS = CODE_TTL_SECONDS;
