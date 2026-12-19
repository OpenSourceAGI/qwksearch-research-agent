// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createSearchServiceImpl, SearchImplType } from '../index';
import { buildSearchBody, ParallelImpl } from './index';

const createMockResponse = (body: object, ok = true, status = 200, statusText = 'OK') =>
  ({
    json: vi.fn().mockResolvedValue(body),
    ok,
    status,
    statusText,
    text: vi.fn().mockResolvedValue(JSON.stringify(body)),
  }) as unknown as Response;

const makeParallelResponse = (results: object[]) => ({
  results,
  search_id: 'search_test',
  session_id: 'session_test',
});

describe('ParallelImpl', () => {
  let impl: ParallelImpl;

  beforeEach(() => {
    impl = new ParallelImpl();
    vi.stubGlobal('fetch', vi.fn());
    process.env.PARALLEL_API_KEY = 'test-parallel-api-key';
    delete process.env.PARALLEL_SEARCH_MODE;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.PARALLEL_API_KEY;
    delete process.env.PARALLEL_SEARCH_MODE;
  });

  it('is registered on the search provider factory', () => {
    expect(createSearchServiceImpl(SearchImplType.Parallel)).toBeInstanceOf(ParallelImpl);
  });

  it('maps Parallel excerpts into the uniform search shape', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      createMockResponse(
        makeParallelResponse([
          {
            excerpts: ['First excerpt', 'Second excerpt'],
            title: 'Example Title',
            url: 'https://example.com/page',
          },
        ]),
      ),
    );

    const result = await impl.query('test query');

    expect(result.query).toBe('test query');
    expect(result.resultNumbers).toBe(1);
    expect(result.results[0]).toMatchObject({
      category: 'general',
      content: 'First excerpt\n\nSecond excerpt',
      engines: ['parallel'],
      parsedUrl: 'example.com',
      title: 'Example Title',
      url: 'https://example.com/page',
    });
  });

  it('sends the API key as x-api-key and never calls Parallel anonymously', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(createMockResponse(makeParallelResponse([])));

    await impl.query('hello');

    const [url, options] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe('https://api.parallel.ai/v1/search');
    expect((options as RequestInit).method).toBe('POST');
    expect((options as RequestInit).headers).toMatchObject({
      'x-api-key': 'test-parallel-api-key',
    });
  });

  it('fails clearly when PARALLEL_API_KEY is missing and does not call Parallel', async () => {
    delete process.env.PARALLEL_API_KEY;

    await expect(impl.query('hello')).rejects.toMatchObject({
      code: 'PRECONDITION_FAILED',
      message: 'PARALLEL_API_KEY is required to search with Parallel.',
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('sends search_queries, objective, and fast mode', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(createMockResponse(makeParallelResponse([])));

    await impl.query('Who raised money for AI chips this year?');

    const body = JSON.parse((vi.mocked(fetch).mock.calls[0][1] as RequestInit).body as string);
    expect(body.search_queries).toEqual(['Who raised money for AI chips']);
    expect(body.objective).toBe('Who raised money for AI chips this year?');
    expect(body.mode).toBe('fast');
    expect(body.advanced_settings.max_results).toBe(10);
  });

  it('honours PARALLEL_SEARCH_MODE when it is a known mode', async () => {
    process.env.PARALLEL_SEARCH_MODE = 'turbo';
    vi.mocked(fetch).mockResolvedValueOnce(createMockResponse(makeParallelResponse([])));

    await impl.query('test');

    const body = JSON.parse((vi.mocked(fetch).mock.calls[0][1] as RequestInit).body as string);
    expect(body.mode).toBe('turbo');
  });

  it('maps searchTimeRange onto source_policy.after_date', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(createMockResponse(makeParallelResponse([])));

    await impl.query('test', { searchTimeRange: 'week' });

    const body = JSON.parse((vi.mocked(fetch).mock.calls[0][1] as RequestInit).body as string);
    expect(body.advanced_settings.source_policy.after_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('throws SERVICE_UNAVAILABLE when fetch throws a network error', async () => {
    vi.mocked(fetch).mockRejectedValue(new Error('ECONNREFUSED'));

    await expect(impl.query('test')).rejects.toMatchObject({
      code: 'SERVICE_UNAVAILABLE',
      message: 'Failed to connect to Parallel.',
    });
  });

  it('throws SERVICE_UNAVAILABLE when the response is not ok', async () => {
    vi.mocked(fetch).mockResolvedValue(
      createMockResponse({ error: 'Unauthorized' }, false, 401, 'Unauthorized'),
    );

    await expect(impl.query('test')).rejects.toMatchObject({
      code: 'SERVICE_UNAVAILABLE',
      message: 'Parallel request failed: Unauthorized',
    });
  });

  it('throws INTERNAL_SERVER_ERROR when response JSON parsing fails', async () => {
    vi.mocked(fetch).mockResolvedValue({
      json: vi.fn().mockRejectedValue(new Error('JSON error')),
      ok: true,
      status: 200,
      text: vi.fn().mockResolvedValue('bad json'),
    } as unknown as Response);

    await expect(impl.query('test')).rejects.toMatchObject({
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Failed to parse Parallel response.',
    });
  });
});

describe('buildSearchBody', () => {
  afterEach(() => {
    delete process.env.PARALLEL_SEARCH_MODE;
  });

  it('keeps a short query as both the keyword query and the objective', () => {
    expect(buildSearchBody('vector database')).toMatchObject({
      objective: 'vector database',
      search_queries: ['vector database'],
    });
  });
});
