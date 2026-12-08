/**
 * Trending news for the QwkSearch homepage widget (`GET /api/news/trending`).
 *
 * Proxies to qwksearch.com so the Worker never bundles `trending-news-api/server`
 * (and its cheerio dependency) into the Cloudflare isolate. The React widget
 * still uses `trending-news-api` on the client against this same-origin path.
 */
import { Hono } from 'hono';

export const newsApp = new Hono();

const QWKSEARCH_NEWS_UPSTREAM = 'https://qwksearch.com/api/news/trending';

newsApp.get('/api/news/trending', async (c) => {
  const url = new URL(c.req.url);
  const upstream = new URL(QWKSEARCH_NEWS_UPSTREAM);
  upstream.search = url.search;

  try {
    const response = await fetch(upstream.toString(), {
      headers: { Accept: 'application/json' },
    });
    const body = await response.arrayBuffer();
    return new Response(body, {
      headers: {
        'Cache-Control': response.headers.get('Cache-Control') ?? 'public, max-age=300',
        'Content-Type': response.headers.get('Content-Type') ?? 'application/json',
      },
      status: response.status,
    });
  } catch (error) {
    console.error('[qwksearch] news proxy failed:', error);
    return Response.json(
      { details: error instanceof Error ? error.message : String(error), error: 'News unavailable' },
      { status: 502 },
    );
  }
});

export default newsApp;
