/**
 * @fileoverview Server half of the widget: joins Wikipedia's daily pageview
 * ranking to headlines from The News API.
 *
 * Shared by the bundled Cloudflare Worker (`worker/index.ts`) and by host apps
 * that would rather serve the widget from an API route they already deploy
 * than stand up a second worker — both go through `handleTrendingNewsRequest`,
 * so there is exactly one wire format for the client in `src/api/trending.ts`
 * to read.
 *
 * Nothing here touches the DOM or React: it is plain `fetch`/`Request`/
 * `Response`, so it runs on Workers, Node 18+, Bun and Deno alike. The News
 * API key stays on the server.
 */

import { HCKRNEWS_SOURCE, getHckrNewsHeadlines, parseHckrNewsLimit } from './hckrnews';
import { HCKR_SOURCE, getHckrHeadlines, parseHckrLimit } from './hckr';
import {
  CURRENT_EVENTS_SOURCE,
  getCurrentEventsHeadlines,
  parseCurrentEventsLimit,
} from './current-events';
import type {
  TrendingNewsWireArticle,
  TrendingNewsWireResponse,
  TrendingNewsWireTopic,
  TrendingNewsWireTopicResponse,
} from './wire';

export * from './hckrnews';
export * from './hckr';
export * from './current-events';
export type {
  TrendingNewsWireArticle,
  TrendingNewsWireResponse,
  TrendingNewsWireTopic,
  TrendingNewsWireTopicResponse,
} from './wire';

/**
 * The most topics a caller may name in `?topics=`. Each one costs an upstream
 * news search, so an unbounded list is a way to burn the API quota in one
 * request.
 */
export const MAX_CUSTOM_TOPICS = 20;

export interface TrendingTopicsOptions {
  /** The News API (thenewsapi.com) token. */
  apiKey: string;
  /** How many topics to return (default 25, capped at 50). */
  limit?: number;
  /** Day to rank by pageviews. Defaults to yesterday UTC — see below. */
  date?: Date;
  /** Injected for tests; defaults to the global `fetch`. */
  fetchImpl?: typeof fetch;
  /**
   * Return a pool of `limit * POOL_MULTIPLIER` topics instead of exactly
   * `limit`, so the caller can sample from it (see `sampleTrendingResponse`).
   */
  pool?: boolean;
}

type WikiTopPage = {
  rank: number;
  article: string;
  views: number;
};

type NewsApiArticle = {
  title?: string;
  description?: string;
  source?: string;
  url?: string;
  published_at?: string;
  image_url?: string;
};

export const DEFAULT_TOPIC_LIMIT = 25;
export const MAX_TOPIC_LIMIT = 50;

/**
 * How many times more topics than asked for are gathered when the answer is
 * going to be sampled. The pool is what makes a refresh show different
 * topics; it is fetched once and cached, then sampled on every request.
 */
export const POOL_MULTIPLIER = 3;

/** Headlines requested per topic in the daily list, and for a single topic. */
const ARTICLES_PER_TOPIC = 20;
const ARTICLES_FOR_SINGLE_TOPIC = 30;

/**
 * Topics whose news search runs at once. The daily list needs one News API
 * call per topic; sequentially that is a visible wait on a homepage widget,
 * and unbounded it would burst the API's rate limit.
 */
const SEARCH_CONCURRENCY = 5;

/**
 * Wikimedia rejects or rate-limits requests without a descriptive User-Agent
 * (https://meta.wikimedia.org/wiki/User-Agent_policy), so name the project
 * and where to find it.
 */
const WIKI_USER_AGENT =
  'trending-news-api (https://github.com/OpenSourceAGI/qwksearch-research-agent)';

/**
 * Why a News API call failed, in the terms the caller can act on:
 *
 * - `auth` — the token is missing, wrong or on a plan that forbids the call.
 *   Retrying is pointless until a human changes something.
 * - `rate_limit` — the meter or the burst limit was hit. Retryable, and the
 *   reason a 502 is worth caching-and-serving-stale rather than re-fetching.
 * - `upstream` — a 5xx or a dead socket on their side.
 */
export type NewsApiFailure = 'auth' | 'rate_limit' | 'upstream';

/**
 * A failure talking to The News API — bad or missing token, exhausted quota,
 * plan restriction, rate limit. Carries the API's own message so it can be
 * shown to whoever has to fix it instead of turning into an empty widget, and
 * a `kind` so a host app can decide between retrying, serving a stale answer,
 * and reporting the failure to a human.
 */
export class NewsApiError extends Error {
  status: number;
  code?: string;
  kind: NewsApiFailure;
  constructor(message: string, status: number, code?: string, kind?: NewsApiFailure) {
    super(message);
    this.name = 'NewsApiError';
    this.status = status;
    this.code = code;
    this.kind = kind ?? classifyNewsApiStatus(status);
  }
}

/** Maps an HTTP status from The News API onto an actionable failure kind. */
function classifyNewsApiStatus(status: number): NewsApiFailure {
  if (status === 429) return 'rate_limit';
  if (status === 401 || status === 402 || status === 403) return 'auth';
  return 'upstream';
}

/**
 * How long one upstream call may take before it is abandoned. Without this a
 * hung upstream holds the widget's request open until the platform kills it,
 * which surfaces to the visitor as a 502/524 they can do nothing about.
 */
const UPSTREAM_TIMEOUT_MS = 8_000;

/**
 * Attempts per upstream call, and the delay before each retry (multiplied by
 * the attempt number). Only transient failures are retried: a 401 or a
 * rejected token would spend three times the quota to reach the same answer.
 */
const UPSTREAM_MAX_ATTEMPTS = 3;
const UPSTREAM_RETRY_BASE_MS = 250;

/** The errors worth a second try: rate limits, 5xx, timeouts and dead sockets. */
function isRetryable(error: unknown): boolean {
  if (error instanceof NewsApiError) return error.kind !== 'auth';
  // A thrown error from `fetch` is a network or timeout failure, not an answer.
  return error instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Runs `fn`, retrying transient upstream failures with a linear backoff.
 *
 * Retryable failures here are exactly the ones that produce a 502 for the
 * visitor (a 429 from The News API, a 5xx from Wikipedia, a socket that never
 * answered), so this is what keeps a momentary upstream wobble from emptying
 * the widget.
 */
async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= UPSTREAM_MAX_ATTEMPTS; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt === UPSTREAM_MAX_ATTEMPTS || !isRetryable(error)) throw error;
      await sleep(UPSTREAM_RETRY_BASE_MS * attempt);
    }
  }
  throw lastError;
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Cache-Control': 'no-store',
};

// Wikipedia's daily "top viewed" list is dominated by navigation pages that
// aren't real trending topics — filter those out rather than surfacing
// "Main Page" as the #1 trend every day.
const NON_ARTICLE_TITLE = /^(Main_Page|Special:|Wikipedia:|Portal:|File:|Talk:|Category:)/i;

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json', ...CORS_HEADERS },
  });
}

/** Clamps a caller-supplied topic count to something we're willing to fetch. */
export function parseTopicLimit(
  raw: string | number | null | undefined,
  fallback: number = DEFAULT_TOPIC_LIMIT
): number {
  const value = typeof raw === 'string' ? Number(raw) : raw;
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return fallback;
  return Math.min(MAX_TOPIC_LIMIT, Math.floor(value));
}

/**
 * Parses a caller-supplied custom topic list (`?topics=a,b,c`, or newline
 * separated) into clean, de-duplicated topic names.
 *
 * Topics come from user settings, so they are untrusted: each one is trimmed,
 * length-capped and compared case-insensitively for de-duplication, and the
 * list is capped at `MAX_CUSTOM_TOPICS`.
 */
export function parseTopicList(raw: string | string[] | null | undefined): string[] {
  if (!raw) return [];
  const parts = Array.isArray(raw) ? raw : raw.split(/[,\n]/);
  const seen = new Set<string>();
  const topics: string[] = [];
  for (const part of parts) {
    const topic = String(part).trim().slice(0, 120);
    if (!topic) continue;
    const key = topic.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    topics.push(topic);
    if (topics.length >= MAX_CUSTOM_TOPICS) break;
  }
  return topics;
}

/** The UTC date the pageviews API has complete data for (see `getTrendingTopics`). */
function defaultPageviewsDate(now: Date = new Date()): Date {
  const d = new Date(now);
  d.setUTCDate(d.getUTCDate() - 1);
  return d;
}

function formatDate(d: Date): string {
  return [
    String(d.getUTCFullYear()).padStart(4, '0'),
    String(d.getUTCMonth() + 1).padStart(2, '0'),
    String(d.getUTCDate()).padStart(2, '0'),
  ].join('-');
}

/**
 * Fetch daily top Wikipedia articles by pageviews for a given date, via the
 * Wikimedia Analytics API.
 */
export async function fetchWikipediaTopPages(
  date: Date,
  limit = DEFAULT_TOPIC_LIMIT,
  fetchImpl: typeof fetch = fetch
): Promise<WikiTopPage[]> {
  const url = (d: Date) => {
    const [year, month, day] = formatDate(d).split('-');
    return `https://wikimedia.org/api/rest_v1/metrics/pageviews/top/en.wikipedia.org/all-access/${year}/${month}/${day}`;
  };

  // The whole request, not just the socket, is inside the retry: a 503 is
  // returned as a perfectly good response, so retrying around `fetch` alone
  // would never see it.
  const res = await withRetry(async () => {
    const first = await fetchImpl(url(date), {
      headers: { 'User-Agent': WIKI_USER_AGENT },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    // Yesterday's ranking is usually published a few hours into the UTC day;
    // before then the API answers 404, so fall back to the day before.
    if (first.status === 404) {
      const earlier = new Date(date);
      earlier.setUTCDate(earlier.getUTCDate() - 1);
      return fetchImpl(url(earlier), {
        headers: { 'User-Agent': WIKI_USER_AGENT },
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      });
    }
    if (!first.ok) {
      throw new Error(`Failed to fetch Wikipedia top pages: ${first.status}`);
    }
    return first;
  });

  type Entry = { article: string; views: number; rank?: number };
  const data = (await res.json()) as { items?: Array<Entry | { articles?: Entry[] }> };

  // The pageviews API nests the ranking one level down
  // (`items[0].articles[]`); accept a flat `items[]` too.
  const raw = (data.items ?? []).flatMap((it) =>
    'articles' in it && Array.isArray(it.articles) ? it.articles : [it as Entry]
  );
  const items = raw.filter((it) => it?.article && !NON_ARTICLE_TITLE.test(it.article));

  return items.slice(0, limit).map((it, i) => ({
    rank: it.rank ?? i + 1,
    article: safeDecode(it.article.replace(/_/g, ' ')),
    views: it.views,
  }));
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Search news for a given query using The News API (thenewsapi.com) — its
 * `/v1/news/all` endpoint, which takes the query as `search`.
 *
 * A non-OK answer throws a `NewsApiError` with the API's own message (bad
 * token, quota, plan limits). The list builders below catch it per topic, so
 * one topic the API dislikes doesn't cost the whole list — but when *every*
 * search fails they rethrow it, so a broken key surfaces as an error instead
 * of an empty widget.
 */
export async function searchNewsForTopic(
  apiKey: string,
  query: string,
  limit = ARTICLES_PER_TOPIC,
  fetchImpl: typeof fetch = fetch
): Promise<NewsApiArticle[]> {
  const url = new URL('https://api.thenewsapi.com/v1/news/all');
  url.searchParams.set('api_token', apiKey);
  url.searchParams.set('search', query);
  url.searchParams.set('language', 'en');
  url.searchParams.set('limit', String(limit));

  // Retried around the status check as well as the socket: The News API
  // reports a rate limit as a normal 429 response, so a retry that only
  // wrapped `fetch` would return the 429 to the caller on the first attempt.
  return withRetry(async () => {
    const res = await fetchImpl(url.toString(), {
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    let data: { data?: NewsApiArticle[]; error?: { code?: string; message?: string } } = {};
    try {
      data = (await res.json()) as typeof data;
    } catch {
      // Non-JSON body; fall through with what the status says.
    }
    if (!res.ok || data.error) {
      const code = data.error?.code;
      const message = data.error?.message ?? `HTTP ${res.status}`;
      throw new NewsApiError(
        `The News API: ${message}${code ? ` (${code})` : ''}`,
        res.status,
        code
      );
    }
    return data.data ?? [];
  });
}

/**
 * Runs `searchNewsForTopic` for each query, keeping per-topic failures from
 * sinking the batch. Returns `null` articles for a failed topic plus the first
 * error seen.
 */
async function searchBatch(
  apiKey: string,
  queries: string[],
  fetchImpl: typeof fetch
): Promise<{ results: Array<NewsApiArticle[] | null>; error?: Error }> {
  let error: Error | undefined;
  const results = await Promise.all(
    queries.map(async (q) => {
      try {
        return await searchNewsForTopic(apiKey, q, ARTICLES_PER_TOPIC, fetchImpl);
      } catch (e) {
        error ??= e instanceof Error ? e : new Error(String(e));
        return null;
      }
    })
  );
  return { results, error };
}

function toArticlePayload(articles: NewsApiArticle[]): TrendingNewsWireArticle[] {
  return articles.map((a) => ({
    title: a.title ?? '',
    url: a.url,
    source: a.source,
    published_at: a.published_at,
    image_url: a.image_url,
  }));
}

/**
 * The daily trending list: Wikipedia's most-viewed articles, each paired with
 * the headlines The News API returns for it. Topics with no headlines are
 * dropped, so we look at up to twice as many Wikipedia entries as the caller
 * asked for topics and stop as soon as the quota is filled.
 *
 * Pageviews lag about a day, so the ranking is read for *yesterday* (UTC)
 * unless a `date` is passed.
 */
export async function getTrendingTopics(
  options: TrendingTopicsOptions
): Promise<TrendingNewsWireResponse> {
  const { apiKey, fetchImpl = fetch } = options;
  const asked = parseTopicLimit(options.limit);
  const limit = options.pool ? Math.min(MAX_TOPIC_LIMIT, asked * POOL_MULTIPLIER) : asked;
  const date = options.date ?? defaultPageviewsDate();

  const candidates = await fetchWikipediaTopPages(
    date,
    Math.min(MAX_TOPIC_LIMIT, limit * 2),
    fetchImpl
  );

  const results: TrendingNewsWireTopic[] = [];
  let searches = 0;
  let failures = 0;
  let firstError: Error | undefined;
  for (let i = 0; i < candidates.length && results.length < limit; i += SEARCH_CONCURRENCY) {
    const batch = candidates.slice(i, i + SEARCH_CONCURRENCY);
    const { results: found, error } = await searchBatch(
      apiKey,
      batch.map((entry) => entry.article),
      fetchImpl
    );
    firstError ??= error;
    searches += found.length;
    failures += found.filter((a) => a === null).length;

    for (let j = 0; j < batch.length; j++) {
      const entry = batch[j];
      const articles = found[j];
      if (!articles || !articles.length) continue;
      results.push({
        topic: entry.article,
        wiki_rank: entry.rank,
        wiki_views: entry.views,
        news_count: articles.length,
        articles: toArticlePayload(articles),
      });
    }
  }

  // Every search failed: that is the API key or quota, not the topics.
  if (searches > 0 && failures === searches && firstError) throw firstError;

  results.sort((a, b) => (a.wiki_rank ?? 999) - (b.wiki_rank ?? 999));

  return {
    source: 'wikipedia_daily_top',
    date: formatDate(date),
    topics: results.slice(0, limit),
  };
}

/** Fisher–Yates shuffle into a new array. `random` is injectable for tests. */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Picks a random `limit` of the pool's topics, in random order, and shuffles
 * the headlines inside each so the lead article differs too.
 *
 * Only the Wikipedia ranking is sampled: a caller-named topic list is exactly
 * what was asked for and keeps its order. Cheap and pure, so it runs on every
 * request, after the cache, which is how each page refresh gets a different
 * answer without a new upstream search.
 */
export function sampleTrendingResponse(
  response: TrendingNewsWireResponse,
  limit: number,
  random: () => number = Math.random
): TrendingNewsWireResponse {
  if (response.source !== 'wikipedia_daily_top') return response;
  return {
    ...response,
    topics: shuffle(response.topics ?? [], random)
      .slice(0, limit)
      .map((t) => ({ ...t, articles: shuffle(t.articles ?? [], random) })),
  };
}

/**
 * The same wire shape as the daily list, but built from topics the caller
 * named instead of Wikipedia's ranking — this is what backs per-user custom
 * topics and an admin-configured default topic list.
 *
 * Ordering is the caller's, not a popularity ranking, so no `wiki_rank` is
 * attached and the result is not re-sorted. Unlike the daily list, a topic
 * with no headlines is *kept* (with `news_count: 0`): the user asked for it by
 * name, and silently dropping it reads as the setting not having been saved.
 * Searches run in the same bounded batches as the daily list.
 */
export async function getCustomTopicNews(
  topics: string[],
  options: { apiKey: string; fetchImpl?: typeof fetch }
): Promise<TrendingNewsWireResponse> {
  const { apiKey, fetchImpl = fetch } = options;
  const wanted = parseTopicList(topics);

  const results: TrendingNewsWireTopic[] = [];
  let failures = 0;
  let firstError: Error | undefined;
  for (let i = 0; i < wanted.length; i += SEARCH_CONCURRENCY) {
    const batch = wanted.slice(i, i + SEARCH_CONCURRENCY);
    const { results: found, error } = await searchBatch(apiKey, batch, fetchImpl);
    firstError ??= error;
    failures += found.filter((a) => a === null).length;

    for (let j = 0; j < batch.length; j++) {
      const topic = batch[j];
      const articles = found[j] ?? [];
      results.push({
        topic,
        news_count: articles.length,
        articles: toArticlePayload(articles),
      });
    }
  }

  if (wanted.length > 0 && failures === wanted.length && firstError) throw firstError;

  return {
    source: 'custom_topics',
    date: formatDate(new Date()),
    topics: results,
  };
}

/** Headlines for a single topic, bypassing the Wikipedia ranking. */
export async function getTopicHeadlines(
  topic: string,
  options: { apiKey: string; fetchImpl?: typeof fetch }
): Promise<TrendingNewsWireTopicResponse> {
  const articles = await searchNewsForTopic(
    options.apiKey,
    topic,
    ARTICLES_FOR_SINGLE_TOPIC,
    options.fetchImpl ?? fetch
  );

  return {
    topic,
    news_count: articles.length,
    articles: toArticlePayload(articles),
  };
}

/**
 * Serves the routes the client speaks:
 *
 * - `GET /` — the daily trending list (`?limit=` topics, default 25).
 * - `GET /?topic=…` — headlines for one topic.
 * - `GET /?topics=a,b,c` — headlines for a caller-named topic list, in that
 *   order, instead of the Wikipedia ranking.
 * - `GET /?source=hckrnews` — the Hacker News front page scraped from
 *   hckrnews.com (`?limit=` stories, default 30), each with its article's
 *   preview image prefetched. Needs no News API key.
 * - `GET /?source=hckr` — the most-upvoted stories on hckrnews.com ("hckr
 *   news"), parsed with cheerio (`?limit=` stories, default 20, by points).
 *   No images, no News API key.
 * - `GET /?source=current-events` — Wikipedia's Portal:Current_events, parsed
 *   with cheerio (`?limit=` stories, default 25): one topic per story per day,
 *   each event with its source links. No images, no News API key.
 *
 * Always answers with JSON, including for failures, so a widget that only
 * reads `error` never has to parse an HTML error page.
 */
export async function handleTrendingNewsRequest(
  request: Request,
  options: {
    apiKey: string | undefined;
    fetchImpl?: typeof fetch;
    /**
     * Randomise the daily ranking per request (default true). A host app that
     * caches the answer passes false to receive the whole pool, and calls
     * `sampleTrendingResponse` itself after its cache.
     */
    sample?: boolean;
  }
): Promise<Response> {
  const { apiKey, fetchImpl, sample = true } = options;
  const params = new URL(request.url).searchParams;

  if (params.get('source') === HCKRNEWS_SOURCE) {
    try {
      return jsonResponse(
        await getHckrNewsHeadlines({
          limit: parseHckrNewsLimit(params.get('limit')),
          images: params.get('images') !== '0',
          fetchImpl,
        })
      );
    } catch (e) {
      return jsonResponse(
        {
          error: 'Failed to fetch hckrnews.com headlines',
          details: e instanceof Error ? e.message : String(e),
        },
        502
      );
    }
  }

  if (params.get('source') === HCKR_SOURCE) {
    try {
      return jsonResponse(
        await getHckrHeadlines({ limit: parseHckrLimit(params.get('limit')), fetchImpl })
      );
    } catch (e) {
      return jsonResponse(
        {
          error: 'Failed to fetch hckr news headlines',
          details: e instanceof Error ? e.message : String(e),
        },
        502
      );
    }
  }

  if (params.get('source') === CURRENT_EVENTS_SOURCE) {
    try {
      return jsonResponse(
        await getCurrentEventsHeadlines({
          limit: parseCurrentEventsLimit(params.get('limit')),
          fetchImpl,
        })
      );
    } catch (e) {
      return jsonResponse(
        {
          error: 'Failed to fetch Wikipedia current events',
          details: e instanceof Error ? e.message : String(e),
        },
        502
      );
    }
  }

  if (!apiKey) {
    return jsonResponse({ error: 'THE_NEWS_API_KEY is not configured' }, 500);
  }

  const topic = params.get('topic');
  // `topics` is only honoured when it survives parsing — a list of nothing but
  // whitespace must fall through to the daily ranking rather than render an
  // empty widget.
  const customTopics = parseTopicList(params.get('topics'));

  try {
    if (topic) {
      return jsonResponse(await getTopicHeadlines(topic, { apiKey, fetchImpl }));
    }

    if (customTopics.length > 0) {
      return jsonResponse(await getCustomTopicNews(customTopics, { apiKey, fetchImpl }));
    }

    const limit = parseTopicLimit(params.get('limit'));
    const pool = await getTrendingTopics({ apiKey, limit, fetchImpl, pool: true });
    return jsonResponse(sample ? sampleTrendingResponse(pool, limit) : pool);
  } catch (e) {
    // A News API failure (bad key, quota) is the actionable part — say that,
    // rather than blaming the step that happened to be running.
    if (e instanceof NewsApiError) {
      return jsonResponse(
        { error: e.message, code: e.code, upstream_status: e.status, kind: e.kind },
        502
      );
    }
    return jsonResponse(
      {
        error: topic
          ? 'Failed to fetch news for topic'
          : customTopics.length > 0
            ? 'Failed to fetch news for topics'
            : 'Failed to fetch Wikipedia trends',
        details: e instanceof Error ? e.message : String(e),
      },
      500
    );
  }
}
