// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_HCKR_LIMIT,
  HCKR_CACHE_MS,
  HCKR_URL,
  clearHckrCache,
  getHckrHeadlines,
  handleTrendingNewsRequest,
  parseHckrHtml,
  parseHckrLimit,
  selectTopStories,
} from '../src/server';
import type { HckrEntry } from '../src/server';

/** hckrnews.com's real front page, fetched unmodified on 2026-11-29. */
const LIVE_HTML = readFileSync(
  resolve(import.meta.dirname, 'fixtures/hckrnews-live-2026-11-29.html'),
  'utf8'
);

function entry(overrides: Partial<HckrEntry>): HckrEntry {
  return {
    id: '1',
    title: 'A story',
    url: 'https://example.com/a',
    source: 'example.com',
    points: 10,
    comments: 2,
    hnUrl: 'https://news.ycombinator.com/item?id=1',
    postedAt: '2026-11-29T10:00:00.000Z',
    postedUnix: 1795946400,
    onHomepage: false,
    isDead: false,
    type: 'story',
    day: '2026-11-29',
    ...overrides,
  };
}

describe('parseHckrHtml on the live page', () => {
  const { entries } = parseHckrHtml(LIVE_HTML);

  it('finds every row of the server-rendered list', () => {
    expect(entries).toHaveLength(114);
    expect(new Set(entries.map((e) => e.id)).size).toBe(114);
    expect(new Set(entries.map((e) => e.day))).toEqual(new Set(['2026-11-29', '2026-11-28']));
  });

  it('reads a normal row completely', () => {
    expect(entries[0]).toEqual({
      id: '50686603',
      title: 'Domes',
      url: 'https://www.shelterpub.com/domes',
      source: 'shelterpub.com',
      points: 4,
      comments: 1,
      hnUrl: 'https://news.ycombinator.com/item?id=50686603',
      postedUnix: 1795953072,
      postedAt: '2026-11-29T11:51:12.000Z',
      onHomepage: true,
      isDead: false,
      type: 'story',
      day: '2026-11-29',
    });
  });

  it('decodes entities in titles and keeps the domain out of them', () => {
    const conway = entries.find((e) => e.id === '50659438');
    expect(conway?.title).toBe("Conway's law just hit your software factory");
    expect(conway?.source).toBe('robert-glaser.de');
  });

  it('flags dead rows from the links, not the li (which never carries the class)', () => {
    const dead = entries.filter((e) => e.isDead);
    expect(dead.map((e) => e.id)).toEqual(['50682114', '50680120', '50677252', '50677014']);
    // What the page serves for a dead story: a literal "undefined" title.
    expect(new Set(dead.map((e) => e.title))).toEqual(new Set(['undefined']));
    expect(dead.every((e) => e.comments === null)).toBe(true);
  });

  it('only sees the story type on this capture', () => {
    expect(new Set(entries.map((e) => e.type))).toEqual(new Set(['story']));
  });

  it('points a self post at its Hacker News item and names that host as the source', () => {
    const selfPost = entries.find((e) => e.id === '50674717');
    expect(selfPost?.url).toBe('https://news.ycombinator.com/item?id=50674717');
    expect(selfPost?.source).toBe('news.ycombinator.com');
    expect(selfPost?.isDead).toBe(false);
  });

  it('marks front-page stories', () => {
    expect(entries.filter((e) => e.onHomepage).length).toBeGreaterThan(20);
  });
});

describe('parseHckrHtml on synthetic markup', () => {
  it('resolves relative links against the base URL', () => {
    const html = `<ul class="entries" id="20261129"><li class="entry row" id="7">
      <a class="hn span3 story " href="item?id=7" data-date="1795953072"><span class="comments span2">3</span><span class="points span1 ">9</span></a>
      <a class="link span15 story " href="/about.html">About <span class="source">(hckrnews.com)</span></a>
    </li></ul>`;
    const [row] = parseHckrHtml(html, 'https://hckrnews.com/').entries;
    expect(row.url).toBe('https://hckrnews.com/about.html');
    expect(row.hnUrl).toBe('https://hckrnews.com/item?id=7');
  });

  it('drops rows with no article link and non-http links', () => {
    const html = `<ul class="entries"><li class="entry" id="1"><a class="hn" href="x"></a></li>
      <li class="entry" id="2"><a class="link" href="javascript:alert(1)">Bad</a></li></ul>`;
    const { entries } = parseHckrHtml(html);
    expect(entries).toHaveLength(1);
    expect(entries[0].url).toBeNull();
  });

  it('treats a dead class on the li as dead too', () => {
    const html = `<ul class="entries"><li class="entry dead" id="1"><a class="link story" href="https://a.example/">T</a></li></ul>`;
    expect(parseHckrHtml(html).entries[0].isDead).toBe(true);
  });

  it('reads the job type from the link class', () => {
    const html = `<ul class="entries"><li class="entry" id="1"><a class="link span15 job " href="https://a.example/">Hiring</a></li></ul>`;
    expect(parseHckrHtml(html).entries[0].type).toBe('job');
  });

  it('returns nothing for markup with no lists', () => {
    expect(parseHckrHtml('<html><body><p>nope</p></body></html>').entries).toEqual([]);
  });
});

describe('selectTopStories', () => {
  it('orders by points, newest first on a tie, and honours the limit', () => {
    const rows = [
      entry({ id: 'a', points: 5, postedUnix: 1 }),
      entry({ id: 'b', points: 50, postedUnix: 2 }),
      entry({ id: 'c', points: 5, postedUnix: 3 }),
      entry({ id: 'd', points: 20, postedUnix: 4 }),
    ];
    expect(selectTopStories(rows, 3).map((e) => e.id)).toEqual(['b', 'd', 'c']);
  });

  it('drops dead rows, jobs, untitled rows, linkless rows and repeated ids', () => {
    const rows = [
      entry({ id: 'dead', isDead: true, points: 999 }),
      entry({ id: 'job', type: 'job', points: 998 }),
      entry({ id: 'undef', title: 'undefined', points: 997 }),
      entry({ id: 'nolink', url: null, points: 996 }),
      entry({ id: 'ok', points: 5 }),
      entry({ id: 'ok', points: 6 }),
    ];
    expect(selectTopStories(rows).map((e) => e.id)).toEqual(['ok']);
  });

  it('gives the live page its top 20 without dead rows', () => {
    const top = selectTopStories(parseHckrHtml(LIVE_HTML).entries, DEFAULT_HCKR_LIMIT);
    expect(top).toHaveLength(20);
    expect(top.some((e) => e.isDead)).toBe(false);
    const points = top.map((e) => e.points ?? 0);
    expect(points).toEqual([...points].sort((a, b) => b - a));
    expect(top[0].title).toBe('Audible removes download option for purchased audiobooks');
  });
});

describe('parseHckrLimit', () => {
  it('defaults, floors and caps', () => {
    expect(parseHckrLimit(undefined)).toBe(20);
    expect(parseHckrLimit('abc')).toBe(20);
    expect(parseHckrLimit('0')).toBe(20);
    expect(parseHckrLimit('7.9')).toBe(7);
    expect(parseHckrLimit(500)).toBe(50);
  });
});

describe('getHckrHeadlines', () => {
  beforeEach(() => {
    clearHckrCache();
    vi.useRealTimers();
  });

  function page(body = LIVE_HTML, status = 200) {
    return vi.fn(async () => new Response(body, { status, headers: { 'content-type': 'text/html' } })) as unknown as typeof fetch;
  }

  it('answers in the widget wire shape, one story per topic', async () => {
    const fetchImpl = page();
    const result = await getHckrHeadlines({ limit: 3, fetchImpl });

    expect(fetchImpl).toHaveBeenCalledWith(HCKR_URL, expect.objectContaining({ headers: expect.any(Object) }));
    expect(result.source).toBe('hckr');
    expect(result.topics).toHaveLength(3);
    expect(result.topics[0]).toEqual({
      topic: 'consumerrights.wiki',
      news_count: 1,
      articles: [
        {
          title: 'Audible removes download option for purchased audiobooks',
          url: expect.stringMatching(/^https:\/\/consumerrights\.wiki\//),
          source: 'consumerrights.wiki',
          published_at: expect.stringMatching(/^2026-11-\d\dT/),
          points: 1368,
          comments: expect.any(Number),
          discussion_url: expect.stringMatching(/^https:\/\/news\.ycombinator\.com\/item\?id=\d+$/),
        },
      ],
    });
  });

  it('reuses the parsed page within the cache window, then refetches', async () => {
    vi.useFakeTimers();
    const fetchImpl = page();
    await getHckrHeadlines({ fetchImpl });
    await getHckrHeadlines({ limit: 5, fetchImpl });
    expect(fetchImpl).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(HCKR_CACHE_MS + 1);
    await getHckrHeadlines({ fetchImpl });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('shares one request between concurrent callers', async () => {
    const fetchImpl = page();
    await Promise.all([getHckrHeadlines({ fetchImpl }), getHckrHeadlines({ fetchImpl })]);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('serves the last good page when a refresh fails', async () => {
    vi.useFakeTimers();
    await getHckrHeadlines({ fetchImpl: page() });
    vi.advanceTimersByTime(HCKR_CACHE_MS + 1);

    const result = await getHckrHeadlines({ fetchImpl: page('down', 503) });
    expect(result.topics.length).toBeGreaterThan(0);
  });

  it('throws when there is nothing to fall back on', async () => {
    await expect(getHckrHeadlines({ fetchImpl: page('down', 503) })).rejects.toThrow(/503/);
    await expect(getHckrHeadlines({ fetchImpl: page('<html></html>') })).rejects.toThrow(/no entries/);
  });
});

describe('handleTrendingNewsRequest ?source=hckr', () => {
  beforeEach(() => clearHckrCache());

  it('needs no News API key', async () => {
    const fetchImpl = vi.fn(async () => new Response(LIVE_HTML)) as unknown as typeof fetch;
    const res = await handleTrendingNewsRequest(new Request('https://x.test/?source=hckr&limit=4'), {
      apiKey: undefined,
      fetchImpl,
    });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.source).toBe('hckr');
    expect(body.topics).toHaveLength(4);
  });

  it('answers 502 JSON when hckrnews.com cannot be read', async () => {
    const fetchImpl = vi.fn(async () => new Response('x', { status: 500 })) as unknown as typeof fetch;
    const res = await handleTrendingNewsRequest(new Request('https://x.test/?source=hckr'), {
      apiKey: undefined,
      fetchImpl,
    });
    expect(res.status).toBe(502);
    expect((await res.json()).error).toMatch(/hckr news/);
  });
});

describe('getTrendingNews — source: hckr', () => {
  it('asks for source=hckr with only a limit and maps the story fields', async () => {
    const { getTrendingNews } = await import('../src/api/trending');
    const { clearTrendingNewsCache } = await import('../src/lib/cache');
    clearTrendingNewsCache();
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      statusText: 'OK',
      json: async () => ({
        source: 'hckr',
        date: '2026-11-29',
        topics: [
          {
            topic: 'github.com',
            news_count: 1,
            articles: [
              {
                title: 'Farewell',
                url: 'https://github.com/x',
                source: 'github.com',
                published_at: '2026-11-29T09:00:00.000Z',
                points: 1120,
                comments: 300,
                discussion_url: 'https://news.ycombinator.com/item?id=1',
              },
            ],
          },
        ],
      }),
    }));
    vi.stubGlobal('fetch', fetchMock);

    const data = await getTrendingNews({
      apiEndpoint: 'https://n.example/api',
      source: 'hckr',
      limit: 15,
      topics: ['ignored'],
    });

    expect(fetchMock.mock.calls[0][0]).toBe('https://n.example/api?source=hckr&limit=15');
    expect(data.source).toBe('hckr');
    expect(data.topics[0].articles[0]).toMatchObject({
      title: 'Farewell',
      source: 'github.com',
      publishedAt: '2026-11-29T09:00:00.000Z',
      points: 1120,
      comments: 300,
      discussionUrl: 'https://news.ycombinator.com/item?id=1',
    });
    vi.unstubAllGlobals();
  });
});
