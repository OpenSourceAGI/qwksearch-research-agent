import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createMockResponse } from '../../test-utils';
import { NetworkConnectionError, PageNotFoundError } from '../../utils/errorType';
import { parallel } from '../parallel';

vi.mock('../../utils/withTimeout', () => ({
  DEFAULT_TIMEOUT: 30000,
  withTimeout: vi.fn(),
}));

describe('parallel crawler', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.PARALLEL_API_KEY;
  });

  it('extracts full content when PARALLEL_API_KEY is set', async () => {
    process.env.PARALLEL_API_KEY = 'test-parallel-api-key';

    const markdown =
      'This is extracted markdown with sufficient length to pass validation. '.repeat(3);

    const mockResponse = createMockResponse({
      extract_id: 'extract_test',
      results: [
        {
          full_content: markdown,
          title: 'Example Title',
          url: 'https://example.com',
        },
      ],
    });

    const { withTimeout } = await import('../../utils/withTimeout');
    vi.mocked(withTimeout).mockResolvedValue(mockResponse as any);

    const result = await parallel('https://example.com', { filterOptions: {} });

    expect(result).toEqual({
      content: markdown,
      contentType: 'text',
      length: markdown.length,
      siteName: 'example.com',
      title: 'Example Title',
      url: 'https://example.com',
    });
    expect(withTimeout).toHaveBeenCalledWith(expect.any(Function), 30000);
  });

  it('sends the API key as x-api-key on the extract request', async () => {
    process.env.PARALLEL_API_KEY = 'test-parallel-api-key';

    const markdown =
      'This is extracted markdown with sufficient length to pass validation. '.repeat(3);
    const mockResponse = createMockResponse({
      results: [{ full_content: markdown, title: 'Example Title', url: 'https://example.com' }],
    });

    const fetchSpy = vi.fn().mockResolvedValue(mockResponse);
    vi.stubGlobal('fetch', fetchSpy);

    const { withTimeout } = await import('../../utils/withTimeout');
    vi.mocked(withTimeout).mockImplementation(async (fn: any) => fn(new AbortController().signal));

    await parallel('https://example.com', { filterOptions: {} });

    expect(fetchSpy).toHaveBeenCalledWith(
      'https://api.parallel.ai/v1/extract',
      expect.objectContaining({
        headers: expect.objectContaining({
          'x-api-key': 'test-parallel-api-key',
        }),
        method: 'POST',
      }),
    );

    const body = JSON.parse(fetchSpy.mock.calls[0][1].body as string);
    expect(body.urls).toEqual(['https://example.com']);
    expect(body.advanced_settings.full_content).toBe(true);

    vi.unstubAllGlobals();
  });

  it('fails clearly when PARALLEL_API_KEY is missing and does not call Parallel', async () => {
    const { withTimeout } = await import('../../utils/withTimeout');

    await expect(parallel('https://example.com', { filterOptions: {} })).rejects.toThrow(
      'PARALLEL_API_KEY is required to extract pages with Parallel.',
    );
    expect(withTimeout).not.toHaveBeenCalled();
  });

  it('throws PageNotFoundError for 404 status', async () => {
    process.env.PARALLEL_API_KEY = 'test-parallel-api-key';

    const mockResponse = createMockResponse('Not Found', {
      ok: false,
      status: 404,
      statusText: 'Not Found',
    });

    const { withTimeout } = await import('../../utils/withTimeout');
    vi.mocked(withTimeout).mockResolvedValue(mockResponse as any);

    await expect(parallel('https://example.com', { filterOptions: {} })).rejects.toThrow(
      PageNotFoundError,
    );
  });

  it('throws NetworkConnectionError for fetch failures', async () => {
    process.env.PARALLEL_API_KEY = 'test-parallel-api-key';

    const { withTimeout } = await import('../../utils/withTimeout');
    vi.mocked(withTimeout).mockRejectedValue(new TypeError('fetch failed'));

    await expect(parallel('https://example.com', { filterOptions: {} })).rejects.toThrow(
      NetworkConnectionError,
    );
  });
});
