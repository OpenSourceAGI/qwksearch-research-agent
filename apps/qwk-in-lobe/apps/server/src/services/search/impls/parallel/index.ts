import {
  type SearchParams,
  type UniformSearchResponse,
  type UniformSearchResult,
} from '@lobechat/types';
import { TRPCError } from '@trpc/server';
import debug from 'debug';
import urlJoin from 'url-join';

import { type SearchServiceImpl } from '../type';
import {
  type ParallelSearchMode,
  type ParallelSearchParameters,
  type ParallelSearchResponse,
} from './type';

const log = debug('lobe-search:Parallel');

const SEARCH_MODES = new Set<ParallelSearchMode>(['advanced', 'basic', 'fast', 'turbo']);

const TIME_RANGE_DAYS: Record<string, number> = {
  day: 1,
  month: 30,
  week: 7,
  year: 365,
};

/**
 * Parallel Search (`POST /v1/search`) as a LobeHub search provider.
 *
 * Enable with `SEARCH_PROVIDERS=parallel` (alone or alongside the existing
 * providers). The Worker reads `PARALLEL_API_KEY` from the environment and
 * refuses to call Parallel without it — Search/Fetch can be anonymous on
 * Parallel's side, but this server only uses the authenticated account.
 *
 * LobeHub hands providers a single query string. Parallel's `/v1` body wants
 * `search_queries` (required keyword queries) plus an optional goal-style
 * `objective`, so the query is sent as the objective and a short keyword
 * form of it as `search_queries`. `mode` defaults to `fast` (Parallel's
 * omitted default is `advanced`, which is slower and more expensive).
 */
export class ParallelImpl implements SearchServiceImpl {
  private get apiKey(): string | undefined {
    const key = process.env.PARALLEL_API_KEY?.trim();
    return key || undefined;
  }

  private get baseUrl(): string {
    return 'https://api.parallel.ai';
  }

  async query(query: string, params: SearchParams = {}): Promise<UniformSearchResponse> {
    log('Starting Parallel query with query: "%s", params: %o', query, params);

    const apiKey = this.apiKey;
    if (!apiKey) {
      throw new TRPCError({
        code: 'PRECONDITION_FAILED',
        message: 'PARALLEL_API_KEY is required to search with Parallel.',
      });
    }

    const endpoint = urlJoin(this.baseUrl, '/v1/search');
    const body = buildSearchBody(query, params);

    log('Constructed request body: %o', body);

    let response: Response;
    const startAt = Date.now();
    let costTime: number;
    try {
      log('Sending request to endpoint: %s', endpoint);
      response = await fetch(endpoint, {
        body: JSON.stringify(body),
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
        },
        method: 'POST',
      });
      log('Received response with status: %d', response.status);
      costTime = Date.now() - startAt;
    } catch (error) {
      log.extend('error')('Parallel fetch error: %o', error);
      throw new TRPCError({
        cause: error,
        code: 'SERVICE_UNAVAILABLE',
        message: 'Failed to connect to Parallel.',
      });
    }

    if (!response.ok) {
      const errorBody = await response.text();
      log.extend('error')(
        `Parallel request failed with status ${response.status}: %s`,
        errorBody.length > 200 ? `${errorBody.slice(0, 200)}...` : errorBody,
      );
      throw new TRPCError({
        cause: errorBody,
        code: 'SERVICE_UNAVAILABLE',
        message: `Parallel request failed: ${response.statusText}`,
      });
    }

    try {
      const parallelResponse = (await response.json()) as ParallelSearchResponse;

      log('Parsed Parallel response: %o', parallelResponse);

      const category =
        params?.searchCategories?.find((cat) => ['news', 'general'].includes(cat)) || 'general';

      const mappedResults = (parallelResponse.results || []).map(
        (result, index): UniformSearchResult => ({
          category,
          content: (result.excerpts || []).filter(Boolean).join('\n\n'),
          engines: ['parallel'],
          parsedUrl: hostnameOf(result.url),
          score: Math.max(0, 1 - index * 0.05),
          title: result.title || '',
          url: result.url,
        }),
      );

      log('Mapped %d results to SearchResult format', mappedResults.length);

      return {
        costTime,
        query,
        resultNumbers: mappedResults.length,
        results: mappedResults,
      };
    } catch (error) {
      log.extend('error')('Error parsing Parallel response: %o', error);
      throw new TRPCError({
        cause: error,
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to parse Parallel response.',
      });
    }
  }
}

export const buildSearchBody = (
  query: string,
  params: SearchParams = {},
): ParallelSearchParameters => {
  const trimmed = query.trim();
  const keywordQuery = keywordQueryFrom(trimmed);
  const category = params.searchCategories?.find((cat) => cat && cat !== 'general');

  const body: ParallelSearchParameters = {
    advanced_settings: {
      max_results: 10,
    },
    mode: resolveSearchMode(),
    objective: category
      ? `Find ${category} results for: ${trimmed || keywordQuery}`
      : trimmed || keywordQuery,
    search_queries: [keywordQuery],
  };

  const afterDate = afterDateFromTimeRange(params.searchTimeRange);
  if (afterDate) {
    body.advanced_settings = {
      ...body.advanced_settings,
      source_policy: { after_date: afterDate },
    };
  }

  return body;
};

const resolveSearchMode = (): ParallelSearchMode => {
  const mode = process.env.PARALLEL_SEARCH_MODE?.trim().toLowerCase();
  if (mode && SEARCH_MODES.has(mode as ParallelSearchMode)) {
    return mode as ParallelSearchMode;
  }
  return 'fast';
};

const keywordQueryFrom = (query: string): string => {
  const words = query.split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'web search';
  return words.slice(0, 6).join(' ');
};

const afterDateFromTimeRange = (range?: string): string | undefined => {
  if (!range || range === 'anytime') return undefined;
  const days = TIME_RANGE_DAYS[range];
  if (!days) return undefined;
  return new Date(Date.now() - days * 86_400 * 1000).toISOString().slice(0, 10);
};

const hostnameOf = (url: string): string => {
  try {
    return url ? new URL(url).hostname : '';
  } catch {
    return '';
  }
};
