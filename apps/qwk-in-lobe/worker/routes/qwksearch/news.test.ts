/**
 * @vitest-environment node
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { newsApp } from './news';

describe('newsApp /api/news/trending', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it('proxies the request to qwksearch.com and returns its JSON', async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        date: '2026-03-07',
        source: 'hckrnews',
        topics: [{ articles: [], news_count: 0, topic: 'AI' }],
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const response = await newsApp.request(
      'http://localhost/api/news/trending?source=hckrnews&limit=3',
    );
    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://qwksearch.com/api/news/trending?source=hckrnews&limit=3',
      expect.any(Object),
    );
    const body = (await response.json()) as { source: string };
    expect(body.source).toBe('hckrnews');
  });

  it('forwards query params for the daily Wikipedia list', async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({ date: '2026-03-07', source: 'wikipedia_daily_top', topics: [] }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const response = await newsApp.request('http://localhost/api/news/trending?limit=2');
    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://qwksearch.com/api/news/trending?limit=2',
      expect.any(Object),
    );
    const body = (await response.json()) as { source: string };
    expect(body.source).toBe('wikipedia_daily_top');
  });

  it('answers 502 when the upstream fetch fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('network down');
      }),
    );

    const response = await newsApp.request('http://localhost/api/news/trending');
    expect(response.status).toBe(502);
    const body = (await response.json()) as { error: string };
    expect(body.error).toBe('News unavailable');
  });
});
