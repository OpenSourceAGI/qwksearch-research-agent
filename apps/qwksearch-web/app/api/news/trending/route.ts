/**
 * @fileoverview Trending news for the homepage widget: Wikipedia's daily
 * most-viewed topics joined to matching headlines from The News API, keeping
 * the API key server-side. `GET /api/news/trending?limit=6`, or
 * `?topic=<name>` for one topic's headlines.
 */
import { serveTrendingNews } from "@/lib/news/trending";
import { withCors, corsPreflight } from "@/lib/cors";

// Public homepage widget — never require an API key. CORS is still applied so
// same-site embeds and intentional cross-origin clients can read the JSON
// (Cloudflare bot challenges on the edge are a separate concern).
export const GET = withCors(serveTrendingNews, { skipApiKeyCheck: true });
export const OPTIONS = corsPreflight;
