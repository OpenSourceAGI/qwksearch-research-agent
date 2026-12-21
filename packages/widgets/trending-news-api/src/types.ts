/**
 * The common item shape every news provider returns (see `providers.ts`):
 * title, link, source domain, points, comments, discussion URL and post time.
 * `publishedAt` is the post time (ISO 8601); `points`, `comments` and
 * `discussionUrl` are only set by Hacker News based providers.
 */
export type NewsArticle = {
  title: string;
  url?: string;
  /** Outlet name or domain, e.g. `github.com`. */
  source?: string;
  publishedAt?: string;
  imageUrl?: string;
  /** Hacker News score (hckrnews source only). */
  points?: number;
  /** Hacker News comment count (hckrnews source only). */
  comments?: number;
  /** Hacker News discussion page (hckrnews source only). */
  discussionUrl?: string;
};

/**
 * Where the widget's headlines come from:
 *
 * - `trending` (default) — Wikipedia's daily most-viewed topics joined to
 *   headlines from The News API (or the caller's `topics`).
 * - `hckrnews` — the Hacker News front page, scraped from hckrnews.com, with
 *   each story's preview image prefetched by the server.
 * - `hckr` — the most-upvoted Hacker News stories of the last day or so, read
 *   from hckrnews.com ("hckr news") and parsed with cheerio; no images.
 * - `current-events` — the dated summaries on Wikipedia's Portal:Current_events,
 *   one topic per story with each event's sources; no images, no API key.
 */
export const TRENDING_NEWS_SOURCES = ['trending', 'hckrnews', 'hckr', 'current-events'] as const;

export type TrendingNewsSource = (typeof TRENDING_NEWS_SOURCES)[number];

export function isTrendingNewsSource(value: unknown): value is TrendingNewsSource {
  return (TRENDING_NEWS_SOURCES as readonly unknown[]).includes(value);
}

export type TrendingTopic = {
  topic: string;
  wikiRank?: number;
  wikiViews?: number;
  newsCount: number;
  articles: NewsArticle[];
};

export type TrendingNewsData = {
  date?: string;
  /** How the list was chosen: `wikipedia_daily_top` or `custom_topics`. */
  source?: string;
  topics: TrendingTopic[];
};

export type TrendingNewsTopicData = {
  topic: string;
  newsCount: number;
  articles: NewsArticle[];
};

export type TrendingNewsOptions = {
  /** URL of a deployed instance of the bundled Cloudflare Worker (`worker/index.ts`). */
  apiEndpoint?: string;
  /** When set, fetches news for this single topic instead of the daily trending list. */
  topic?: string;
  /**
   * When set, fetches headlines for exactly these topics, in this order,
   * instead of the daily Wikipedia ranking. Ignored when `topic` is set.
   */
  topics?: string[];
  /** Max trending topics to request from the worker (default 25). */
  limit?: number;
  /** Headline source (default `trending`). Every source but `trending` ignores `topic`/`topics`. */
  source?: TrendingNewsSource;
};
