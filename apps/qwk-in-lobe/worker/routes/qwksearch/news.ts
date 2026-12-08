/**
 * Trending news for the QwkSearch homepage widget (`GET /api/news/trending`).
 *
 * Uses `trending-news-api/server` when a News API key is configured; otherwise
 * proxies to qwksearch.com so the widget still works on a fresh deploy. The
 * `hckrnews` / `hckr` sources never need a key and are served locally.
 */
import { Hono } from 'hono';
import { handleTrendingNewsRequest } from 'trending-news-api/server';

export const newsApp = new Hono();

const QWKSEARCH_NEWS_FALLBACK = 'https://qwksearch.com/api/news/trending';

const newsApiKey = () =>
  process.env.THENEWSAPI_KEY || process.env.NEWS_API_KEY || process.env.THE_NEWS_API_KEY;

newsApp.get('/api/news/trending', async (c) => {
  const url = new URL(c.req.url);
  const source = url.searchParams.get('source');
  const apiKey = newsApiKey();

  // Keyless Hacker News sources always run in-process.
  if (source === 'hckrnews' || source === 'hckr' || apiKey) {
    return handleTrendingNewsRequest(c.req.raw, { apiKey });
  }

  // No News API key → proxy the Wikipedia+News daily list from qwksearch.com.
  const upstream = new URL(QWKSEARCH_NEWS_FALLBACK);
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
