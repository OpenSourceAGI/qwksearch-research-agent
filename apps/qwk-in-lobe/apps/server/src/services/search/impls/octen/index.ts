import {
  type SearchParams,
  type UniformSearchResponse,
  type UniformSearchResult,
} from '@lobechat/types';
import { TRPCError } from '@trpc/server';
import debug from 'debug';
import urlJoin from 'url-join';

import { type SearchServiceImpl } from '../type';
import { type OctenSearchParameters, type OctenSearchResponse } from './type';

const log = debug('lobe-search:Octen');

/**
 * Octen Web Search implementation.
 *
 * Key resolution: optional constructor override (per-user / settings) →
 * `OCTEN_API_KEY` env (self-host / operator fallback).
 */
export class OctenImpl implements SearchServiceImpl {
  private readonly overrideApiKey?: string;

  constructor(options: { apiKey?: string } = {}) {
    this.overrideApiKey = options.apiKey?.trim() || undefined;
  }

  private get apiKey(): string | undefined {
    return this.overrideApiKey || process.env.OCTEN_API_KEY || undefined;
  }

  private get baseUrl(): string {
    return 'https://api.octen.ai';
  }

  async query(query: string, params: SearchParams = {}): Promise<UniformSearchResponse> {
    log('Starting Octen query with query: "%s", params: %o', query, params);
    const endpoint = urlJoin(this.baseUrl, '/search');

    const body: OctenSearchParameters = {
      count: 15,
      format: 'text',
      highlight: { enable: true },
      query,
      result_type: 'standard',
      safesearch: 'strict',
      time_range:
        params?.searchTimeRange && params.searchTimeRange !== 'anytime'
          ? params.searchTimeRange
          : undefined,
    };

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
          'x-api-key': this.apiKey ? this.apiKey : '',
        },
        method: 'POST',
      });
      log('Received response with status: %d', response.status);
      costTime = Date.now() - startAt;
    } catch (error) {
      log.extend('error')('Octen fetch error: %o', error);
      throw new TRPCError({
        cause: error,
        code: 'SERVICE_UNAVAILABLE',
        message: 'Failed to connect to Octen.',
      });
    }

    if (!response.ok) {
      const errorBody = await response.text();
      log.extend('error')(
        `Octen request failed with status ${response.status}: %s`,
        errorBody.length > 200 ? `${errorBody.slice(0, 200)}...` : errorBody,
      );
      throw new TRPCError({
        cause: errorBody,
        code: 'SERVICE_UNAVAILABLE',
        message: `Octen request failed: ${response.statusText}`,
      });
    }

    try {
      const octenResponse = (await response.json()) as OctenSearchResponse;
      log('Parsed Octen response: %o', octenResponse);

      if (typeof octenResponse.code === 'number' && octenResponse.code !== 0) {
        throw new TRPCError({
          code: 'SERVICE_UNAVAILABLE',
          message: octenResponse.msg || `Octen error code ${octenResponse.code}`,
        });
      }

      const category =
        params?.searchCategories?.find((cat) => ['news', 'general'].includes(cat)) || 'general';

      const mappedResults = (octenResponse.data?.results || []).map(
        (result, index): UniformSearchResult => ({
          category,
          content: result.highlight || result.full_content || '',
          engines: ['octen'],
          parsedUrl: result.url ? new URL(result.url).hostname : '',
          score: Math.max(0, 1 - index * 0.05),
          title: result.title || '',
          url: result.url || '',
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
      if (error instanceof TRPCError) throw error;
      log.extend('error')('Error parsing Octen response: %o', error);
      throw new TRPCError({
        cause: error,
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to parse Octen response.',
      });
    }
  }
}
