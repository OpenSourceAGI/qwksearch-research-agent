/**
 * Relying-party backend helper.
 *
 * After the browser returns a FedCM token (an authorization code from this
 * IdP), the RP server checks the nonce it generated and exchanges the code at
 * `/fedcm/token` before creating its own session.
 */

export interface RedeemFedcmCodeInput {
  clientId: string;
  clientSecret?: string;
  code: string;
  fetchImpl?: typeof fetch;
  nonce: string;
  tokenEndpoint: string;
}

export interface FedcmTokenResponse {
  access_token: string;
  expires_in: number;
  nonce: string;
  token_type: string;
  user: {
    email: string;
    id: string;
    name: string;
    picture: string;
  };
}

export const redeemFedcmCode = async (input: RedeemFedcmCodeInput): Promise<FedcmTokenResponse> => {
  if (!input.code) throw new Error('missing FedCM authorization code');
  if (!input.nonce) throw new Error('missing nonce');
  if (!input.clientId) throw new Error('missing client_id');

  const fetchImpl = input.fetchImpl ?? fetch;
  const body: Record<string, string> = {
    grant_type: 'authorization_code',
    code: input.code,
    client_id: input.clientId,
    nonce: input.nonce,
  };
  if (input.clientSecret) body.client_secret = input.clientSecret;

  const response = await fetchImpl(input.tokenEndpoint, {
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
    method: 'POST',
  });

  const payload = (await response.json()) as FedcmTokenResponse & { error?: string };
  if (!response.ok) {
    throw new Error(payload.error || `token exchange failed (${response.status})`);
  }
  if (payload.nonce !== input.nonce) {
    throw new Error('nonce mismatch');
  }
  if (!payload.user?.id) {
    throw new Error('token response is missing the user');
  }
  return payload;
};
