import { getTrendingNews } from './api/trending';
import { isTrendingNewsSource } from './types';
import type { NewsArticle, TrendingNewsData, TrendingNewsOptions, TrendingNewsSource } from './types';

/**
 * The common item shape: title, url, source domain, points, comments,
 * discussion URL and post time (`publishedAt`). See {@link NewsArticle}.
 */
export type NewsItem = NewsArticle;

export type NewsProviderFetchOptions = Omit<TrendingNewsOptions, 'source'>;

/** One place the widget can get its headlines from. */
export interface NewsProvider {
  id: TrendingNewsSource;
  /** Short name for the settings menu and the widget heading. */
  label: string;
  /** One line under the label in the settings menu. */
  description: string;
  /**
   * Fetches the provider's list: topics holding {@link NewsItem}s. A provider
   * that is a flat list returns one topic per item.
   */
  fetch(options: NewsProviderFetchOptions): Promise<TrendingNewsData>;
}

function viaWorker(
  id: TrendingNewsSource
): (options: NewsProviderFetchOptions) => Promise<TrendingNewsData> {
  return (options) => getTrendingNews({ ...options, source: id });
}

/**
 * Every provider the settings menu offers, default first. To add one: give
 * its id a place in `TRENDING_NEWS_SOURCES`, serve it from
 * `handleTrendingNewsRequest` under `?source=<id>`, and list it here.
 */
export const NEWS_PROVIDERS: readonly NewsProvider[] = [
  {
    id: 'trending',
    label: 'Trending topics',
    description: 'Wikipedia’s most-viewed topics with the latest headlines',
    fetch: viaWorker('trending'),
  },
  {
    id: 'hckrnews',
    label: 'Hacker News',
    description: 'The Hacker News front page with preview images',
    fetch: viaWorker('hckrnews'),
  },
  {
    id: 'hckr',
    label: 'hckr news',
    description: 'Top Hacker News stories by points, from hckrnews.com',
    fetch: viaWorker('hckr'),
  },
  {
    id: 'current-events',
    label: 'Current events',
    description: 'Wikipedia’s Portal:Current events, with each story’s sources',
    fetch: viaWorker('current-events'),
  },
];

/** Provider shown when the user has not chosen one — what the widget always showed. */
export const DEFAULT_NEWS_PROVIDER_ID: TrendingNewsSource = 'trending';

export function getNewsProvider(id: unknown): NewsProvider | undefined {
  return NEWS_PROVIDERS.find((provider) => provider.id === id);
}

/** `value` when it names a provider, otherwise the default. */
export function resolveNewsProviderId(value: unknown): TrendingNewsSource {
  return isTrendingNewsSource(value) && getNewsProvider(value) ? value : DEFAULT_NEWS_PROVIDER_ID;
}

/** Every item of a provider's answer, in order. */
export function flattenNewsItems(data: TrendingNewsData | null | undefined): NewsItem[] {
  return (data?.topics ?? []).flatMap((topic) => topic.articles);
}
