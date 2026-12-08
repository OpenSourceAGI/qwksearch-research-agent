/**
 * @vitest-environment node
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('trending-news-api/server', () => ({
  handleTrendingNewsRequest: vi.fn(async () =>
    Response.json({ date: '2026-03-07', source: 'hckrnews', topics: [] }),
  ),
}));

import { handleTrendingNewsRequest } from 'trending-news-api/server';

import { newsApp } from './news';

describe('newsApp /api/news/trending', () => {
  beforeEach(() => {
    vi.mocked(handleTrendingNewsRequest).mockClear();
    vi.unstubAllGlobals();
    delete process.env.THENEWSAPI_KEY;
    delete process.env.NEWS_API_KEY;
    delete process.env.THE_NEWS_API_KEY;
  });

  it('serves hckrnews through trending-news-api without a News API key', async () => {
    const response = await newsApp.request('http://localhost/api/news/trending?source=hckrnews&limit=3');
    expect(response.status).toBe(200);
    expect(handleTrendingNewsRequest).toHaveBeenCalledOnce();
    const body = await response.json();
    expect(body.source).toBe('hckrnews');
  });

  it('proxies the daily list to qwksearch.com when no API key is set', async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({ date: '2026-03-07', source: 'wikipedia_daily_top', topics: [{ topic: 'AI', news_count: 0, articles: [] }] }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const response = await newsApp.request('http://localhost/api/news/trending?limit=2');
    expect(response.status).toBe(200);
    expect(handleTrendingNewsRequest).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('https://qwksearch.com/api/news/trending'),
      expect.any(Object),
    );
    const body = await response.json();
    expect(body.source).toBe('wikipedia_daily_top');
  });

  it('uses the local handler when a News API key is configured', async () => {
    process.env.THENEWSAPI_KEY = 'test-key';
    const response = await newsApp.request('http://localhost/api/news/trending?limit=2');
    expect(response.status).toBe(200);
    expect(handleTrendingNewsRequest).toHaveBeenCalledOnce();
    const [, options] = vi.mocked(handleTrendingNewsRequest).mock.calls[0];
    expect(options?.apiKey).toBe('test-key');
  });
});
