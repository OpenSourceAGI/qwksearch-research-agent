/**
 * Browser SDK served at `/fedcm/rp.js`.
 *
 * Chrome asks IdPs to ship the FedCM wrapper so RPs do not each re-implement
 * `navigator.credentials.get()`. The SDK only talks to the browser; the RP
 * backend still has to redeem the returned authorization code.
 */

export const FEDCM_RP_SDK_SOURCE = `/*! QwkSearch FedCM relying-party SDK */
(function (global) {
  function createNonce() {
    var bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }

  function isAvailable() {
    return typeof global.IdentityCredential !== 'undefined' ||
      (global.navigator && global.navigator.credentials && 'get' in global.navigator.credentials);
  }

  async function signIn(options) {
    if (!options || !options.configURL || !options.clientId) {
      throw new Error('configURL and clientId are required');
    }
    var nonce = options.nonce || createNonce();
    var credential = await global.navigator.credentials.get({
      identity: {
        providers: [{
          configURL: options.configURL,
          clientId: options.clientId,
          params: { nonce: nonce },
        }],
        mode: options.mode || 'active',
      },
    });
    if (!credential || !credential.token) {
      throw new Error('FedCM sign-in did not return a token');
    }
    return {
      token: credential.token,
      nonce: nonce,
      configURL: credential.configURL,
      isAutoSelected: !!credential.isAutoSelected,
    };
  }

  global.QwkSearchFedCM = {
    createNonce: createNonce,
    isAvailable: isAvailable,
    signIn: signIn,
  };
})(typeof window !== 'undefined' ? window : globalThis);
`;
