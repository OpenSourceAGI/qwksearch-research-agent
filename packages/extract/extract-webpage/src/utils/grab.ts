/**
 * Fetch wrapper for grabbing binary content
 * Replacement for grab-url package using standard fetch API
 */
import { assertPublicHttpUrl, SsrfBlockedError } from "./ssrf-guard";

export interface GrabOptions {
  responseType?: "text" | "arraybuffer";
  /** Timeout in seconds */
  timeout?: number;
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  /**
   * When true, block non-http(s) schemes and URLs that resolve to private /
   * reserved addresses (loopback, RFC1918, link-local, ULA, etc.). Redirects
   * are followed manually and each hop is re-validated.
   *
   * Opt-in so intentional internal scraping (localhost Docker proxies) keeps
   * working by default. Apps that accept user-submitted URLs should enable this.
   */
  blockPrivateAddresses?: boolean;
  /** Max redirects to follow when blockPrivateAddresses is enabled. Default 5. */
  maxRedirects?: number;
}

export { SsrfBlockedError };

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

export default async function grab(
  url: string,
  options?: GrabOptions & { responseType?: "text" }
): Promise<string>;
export default async function grab(
  url: string,
  options: GrabOptions & { responseType: "arraybuffer" }
): Promise<ArrayBuffer>;
export default async function grab(
  url: string,
  options: GrabOptions = {}
): Promise<string | ArrayBuffer> {
  const timeoutMs = options.timeout ? options.timeout * 1000 : 10000;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  const blockPrivate = options.blockPrivateAddresses === true;
  const maxRedirects = options.maxRedirects ?? 5;

  try {
    if (!blockPrivate) {
      const response = await fetch(url, {
        method: options.method,
        headers: options.headers,
        body: options.body,
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      if (options.responseType === "arraybuffer") {
        return await response.arrayBuffer();
      }
      return await response.text();
    }

    let currentUrl = url;
    let redirects = 0;
    // First hop + each redirect target must pass the SSRF checks.
    await assertPublicHttpUrl(currentUrl);

    while (true) {
      const response = await fetch(currentUrl, {
        method: options.method,
        headers: options.headers,
        body: options.body,
        signal: controller.signal,
        redirect: "manual",
      });

      if (REDIRECT_STATUSES.has(response.status)) {
        const location = response.headers.get("location");
        if (!location) {
          throw new SsrfBlockedError(
            `Blocked URL: redirect from "${currentUrl}" missing Location header`
          );
        }
        redirects += 1;
        if (redirects > maxRedirects) {
          throw new SsrfBlockedError(
            `Blocked URL: exceeded max redirects (${maxRedirects})`
          );
        }
        currentUrl = new URL(location, currentUrl).href;
        await assertPublicHttpUrl(currentUrl);
        continue;
      }

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      if (options.responseType === "arraybuffer") {
        return await response.arrayBuffer();
      }
      return await response.text();
    }
  } catch (error) {
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}
