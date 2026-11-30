import { permanentRedirect } from 'next/navigation';

/**
 * `/legal/privacy` used to serve the combined Terms of Service and Privacy
 * Policy. The two now live at `/terms` and `/privacy`; this keeps old links
 * working. It lands on `/privacy`, the page this URL's name promised.
 * `next.config.mjs` redirects the same path before it gets here.
 */
export default function LegacyPrivacyRedirect(): never {
    permanentRedirect('/privacy');
}
