import type { CrawlImpl, CrawlSuccessResult } from '../type';
import { PageNotFoundError, toFetchError } from '../utils/errorType';
import { createHTTPStatusError, parseJSONResponse } from '../utils/response';
import { DEFAULT_TIMEOUT, withTimeout } from '../utils/withTimeout';

interface ParallelExtractResult {
  excerpts?: string[];
  full_content?: string | null;
  title?: string | null;
  url: string;
}

interface ParallelExtractError {
  content?: string;
  error_type?: string;
  http_status_code?: number;
  url: string;
}

interface ParallelExtractResponse {
  errors?: ParallelExtractError[];
  extract_id?: string;
  results?: ParallelExtractResult[];
}

/**
 * Parallel Extract (`POST /v1/extract`) crawler.
 *
 * Enable by listing `parallel` in `CRAWLER_IMPLS`. Requires `PARALLEL_API_KEY`;
 * a missing key fails before the request so this Worker never calls Parallel
 * anonymously.
 */
export const parallel: CrawlImpl = async (url) => {
  const apiKey = process.env.PARALLEL_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('PARALLEL_API_KEY is required to extract pages with Parallel.');
  }

  let res: Response;

  try {
    res = await withTimeout(
      (signal) =>
        fetch('https://api.parallel.ai/v1/extract', {
          body: JSON.stringify({
            advanced_settings: {
              full_content: true,
            },
            urls: [url],
          }),
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
          },
          method: 'POST',
          signal,
        }),
      DEFAULT_TIMEOUT,
    );
  } catch (e) {
    throw toFetchError(e);
  }

  if (!res.ok) {
    if (res.status === 404) {
      throw new PageNotFoundError(res.statusText);
    }

    throw await createHTTPStatusError(res, 'Parallel');
  }

  const data = await parseJSONResponse<ParallelExtractResponse>(res, 'Parallel');

  const firstError = data.errors?.[0];
  if ((!data.results || data.results.length === 0) && firstError) {
    if (firstError.http_status_code === 404) {
      throw new PageNotFoundError(firstError.content || 'Not Found');
    }
    throw new Error(
      firstError.content ||
        `Parallel extract failed${firstError.error_type ? `: ${firstError.error_type}` : ''}`,
    );
  }

  if (!data.results || data.results.length === 0) {
    console.warn('Parallel API returned no results for URL:', url);
    return;
  }

  const firstResult = data.results[0];
  const content =
    firstResult.full_content || (firstResult.excerpts || []).filter(Boolean).join('\n\n');

  if (!content || content.length < 100) {
    return;
  }

  let hostname = url;
  try {
    hostname = new URL(url).hostname;
  } catch {
    hostname = url;
  }

  return {
    content,
    contentType: 'text',
    length: content.length,
    siteName: hostname,
    title: firstResult.title || hostname,
    url: firstResult.url || url,
  } satisfies CrawlSuccessResult;
};
