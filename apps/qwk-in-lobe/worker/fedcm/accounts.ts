/**
 * Map the Worker session user onto a FedCM account record.
 *
 * This deployment has no password sign-in: every browser is a guest user
 * (`worker/users`). FedCM lists that guest (or the shared local user) as the
 * signed-in account. D1 `lobe_users` may already hold a name/email; otherwise
 * a stable display identity is derived from the account id and `APP_URL`.
 */

import { getCfEnv } from '../cf/env';
import { listApprovedClients } from './store';
import { fedcmUrl, getIdpOrigin } from './origin';

export interface FedcmAccount {
  approved_clients?: string[];
  email: string;
  id: string;
  login_hints?: string[];
  name: string;
  picture: string;
  username: string;
}

export interface AccountProfile {
  email?: string | null;
  name?: string | null;
}

export const loadAccountProfile = async (accountId: string): Promise<AccountProfile> => {
  const db = getCfEnv()?.DB;
  if (!db) return {};

  try {
    const row = await db
      .prepare('SELECT name, email FROM lobe_users WHERE id = ?')
      .bind(accountId)
      .first<{ email: string | null; name: string | null }>();
    return { email: row?.email, name: row?.name };
  } catch (error) {
    console.error('[fedcm] could not load account profile:', error);
    return {};
  }
};

export const toFedcmAccount = async (
  accountId: string,
  profile: AccountProfile = {},
): Promise<FedcmAccount> => {
  const origin = getIdpOrigin();
  const host = new URL(origin).hostname;
  const shortId = accountId.replace(/^guest_/, '').slice(0, 12);
  const name = profile.name?.trim() || 'QwkSearch user';
  const email = profile.email?.trim() || `${accountId}@guest.${host}`;
  const approved = await listApprovedClients(accountId);

  return {
    id: accountId,
    name,
    username: accountId,
    email,
    picture: fedcmUrl('/app-icons/icon-192x192.png', origin),
    login_hints: [accountId, email, shortId],
    ...(approved.length > 0 ? { approved_clients: approved } : {}),
  };
};
