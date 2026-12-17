/**
 * @fileoverview Snake_case wire shapes shared by the trending-news server
 * handlers. Kept in a cheerio-free module so hosts can import `hckrnews`
 * without pulling the HTML parser used by the `hckr` source.
 */

/** One headline, in the snake_case wire shape the client maps to camelCase. */
export interface TrendingNewsWireArticle {
  title: string;
  url?: string;
  source?: string;
  published_at?: string;
  image_url?: string;
  /** Hacker News score, for `source=hckrnews` headlines. */
  points?: number;
  /** Hacker News comment count, for `source=hckrnews` headlines. */
  comments?: number;
  /** The Hacker News discussion page, for `source=hckrnews` headlines. */
  discussion_url?: string;
}

/** One trending topic with the headlines matched to it. */
export interface TrendingNewsWireTopic {
  topic: string;
  wiki_rank?: number;
  wiki_views?: number;
  news_count: number;
  articles: TrendingNewsWireArticle[];
}

/** Body of `GET /` — the daily trending list. */
export interface TrendingNewsWireResponse {
  source: string;
  date: string;
  topics: TrendingNewsWireTopic[];
}

/** Body of `GET /?topic=…` — headlines for one topic. */
export interface TrendingNewsWireTopicResponse {
  topic: string;
  news_count: number;
  articles: TrendingNewsWireArticle[];
}
