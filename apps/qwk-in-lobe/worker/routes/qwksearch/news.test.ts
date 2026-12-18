/**
 * @vitest-environment node
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const getHckrNewsHeadlines = vi.fn();

vi.mock('../../../../../packages/widgets/trending-news-api/src/server/hckrnews', () => ({
  getHckrNewsHeadlines: (...args: unknown[]) => getHckrNewsHeadlines(...args),
  parseHckrNewsLimit: (raw: string | null) => {
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? Math.min(60, Math.floor(n)) : 30;
  },
}));

import { newsApp } from './news';

describe('newsApp /api/news/trending', () => {
  beforeEach(() => {
    getHckrNewsHeadlines.mockReset();
    getHckrNewsHeadlines.mockResolvedValue({
      date: '2026-03-07',
      source: 'hckrnews',
      topics: [{ articles: [{ title: 'AI', url: 'https://x.test' }], news_count: 1, topic: 'AI' }],
    });
  });

  it('serves hckrnews in-process without proxying to qwksearch.com', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const response = await newsApp.request(
      'http://localhost/api/news/trending?source=hckrnews&limit=3&images=0',
    );
    expect(response.status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(getHckrNewsHeadlines).toHaveBeenCalledWith({ images: false, limit: 3 });
    const body = (await response.json()) as { source: string };
    expect(body.source).toBe('hckrnews');

    vi.unstubAllGlobals();
  });

  it('defaults to hckrnews when source is omitted', async () => {
    const response = await newsApp.request('http://localhost/api/news/trending?limit=2');
    expect(response.status).toBe(200);
    expect(getHckrNewsHeadlines).toHaveBeenCalledWith({ images: true, limit: 2 });
  });

  it('rejects non-hckrnews sources instead of cross-origin proxying', async () => {
    const response = await newsApp.request('http://localhost/api/news/trending?source=trending');
    expect(response.status).toBe(400);
    expect(getHckrNewsHeadlines).not.toHaveBeenCalled();
    const body = (await response.json()) as { source: string };
    expect(body.source).toBe('unavailable');
  });

  it('answers 502 when hckrnews.com cannot be read', async () => {
    getHckrNewsHeadlines.mockRejectedValueOnce(new Error('network down'));

    const response = await newsApp.request(
      'http://localhost/api/news/trending?source=hckrnews',
    );
    expect(response.status).toBe(502);
    const body = (await response.json()) as { error: string };
    expect(body.error).toMatch(/hckrnews/);
  });
});
