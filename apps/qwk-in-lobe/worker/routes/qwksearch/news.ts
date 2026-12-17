/**
 * Trending news for the QwkSearch homepage widget (`GET /api/news/trending`).
 *
 * Serves `source=hckrnews` in-process from the cheerio-free
 * `trending-news-api/server/hckrnews` entry. That avoids proxying to
 * qwksearch.com, which sits behind Cloudflare bot challenges that return 522 /
 * HTML challenge pages without CORS headers — the previous proxy + browser
 * fallback spammed the console on qwk.email.
 *
 * Other sources (Wikipedia / News API / cheerio-based `hckr`) are not served
 * here. The homepage rail only asks for hckrnews.
 */
import { Hono } from 'hono';
// Relative into the monorepo package so CI/vitest resolve the cheerio-free
// entry without waiting on an npm publish of `trending-news-api/server/hckrnews`.
import {
  getHckrNewsHeadlines,
  parseHckrNewsLimit,
} from '../../../../../packages/widgets/trending-news-api/src/server/hckrnews';

export const newsApp = new Hono();

newsApp.get('/api/news/trending', async (c) => {
  const url = new URL(c.req.url);
  const source = url.searchParams.get('source') ?? 'hckrnews';

  if (source !== 'hckrnews') {
    return Response.json(
      {
        date: new Date().toISOString().slice(0, 10),
        error: `Source "${source}" is not available on this host; use source=hckrnews`,
        source: 'unavailable',
        topics: [],
      },
      { status: 400 },
    );
  }

  try {
    const body = await getHckrNewsHeadlines({
      images: url.searchParams.get('images') !== '0',
      limit: parseHckrNewsLimit(url.searchParams.get('limit')),
    });
    return Response.json(body, {
      headers: { 'Cache-Control': 'public, max-age=300' },
      status: 200,
    });
  } catch (error) {
    console.error('[qwksearch] hckrnews fetch failed:', error);
    return Response.json(
      {
        details: error instanceof Error ? error.message : String(error),
        error: 'Failed to fetch hckrnews.com headlines',
      },
      { status: 502 },
    );
  }
});

export default newsApp;
