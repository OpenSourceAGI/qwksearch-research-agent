/** Tiny HTML pages for FedCM login_url and a same-origin RP demo. */

import { fedcmUrl, getIdpOrigin } from './origin';

const escapeHtml = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

export const renderLoginPage = (signedIn: boolean): string => {
  const origin = getIdpOrigin();
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Sign in to QwkSearch</title>
    <style>
      body { font-family: system-ui, sans-serif; margin: 2rem; line-height: 1.5; color: #111; }
      main { max-width: 32rem; }
      button { font: inherit; padding: 0.5rem 1rem; }
    </style>
  </head>
  <body>
    <main>
      <h1>QwkSearch</h1>
      <p>${
        signedIn
          ? 'This browser already has a QwkSearch session. You can close this window and continue.'
          : 'Continue to create a QwkSearch session for this browser.'
      }</p>
      <p>Origin: <code>${escapeHtml(origin)}</code></p>
      <button id="continue" type="button">Continue</button>
    </main>
    <script>
      const closeDialog = () => {
        if (window.IdentityProvider && typeof IdentityProvider.close === 'function') {
          IdentityProvider.close();
        }
      };
      document.getElementById('continue').addEventListener('click', closeDialog);
      if (${signedIn ? 'true' : 'false'}) closeDialog();
    </script>
  </body>
</html>`;
};

export const renderRpDemoPage = (clientId: string): string => {
  const origin = getIdpOrigin();
  const configURL = fedcmUrl('/fedcm.json', origin);
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>FedCM relying-party demo</title>
    <style>
      body { font-family: system-ui, sans-serif; margin: 2rem; line-height: 1.5; }
      pre { background: #f4f4f5; padding: 1rem; overflow: auto; }
      button { font: inherit; padding: 0.5rem 1rem; }
    </style>
  </head>
  <body>
    <h1>FedCM demo</h1>
    <p>Uses this IdP as both identity provider and relying party.</p>
    <button id="signin" type="button">Sign in with QwkSearch</button>
    <pre id="out">Idle</pre>
    <script src="${escapeHtml(fedcmUrl('/fedcm/rp.js', origin))}"></script>
    <script>
      const out = document.getElementById('out');
      document.getElementById('signin').addEventListener('click', async () => {
        out.textContent = 'Waiting for the browser…';
        try {
          const nonce = QwkSearchFedCM.createNonce();
          const result = await QwkSearchFedCM.signIn({
            configURL: ${JSON.stringify(configURL)},
            clientId: ${JSON.stringify(clientId)},
            nonce,
          });
          const session = await fetch('/fedcm/token', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              grant_type: 'authorization_code',
              code: result.token,
              client_id: ${JSON.stringify(clientId)},
              nonce,
            }),
          });
          out.textContent = JSON.stringify(await session.json(), null, 2);
        } catch (error) {
          out.textContent = String(error);
        }
      });
    </script>
  </body>
</html>`;
};
