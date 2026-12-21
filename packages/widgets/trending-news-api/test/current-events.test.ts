// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CURRENT_EVENTS_URL,
  DEFAULT_CURRENT_EVENTS_LIMIT,
  MAX_CURRENT_EVENTS_LIMIT,
  clearCurrentEventsCache,
  getCurrentEventsHeadlines,
  groupCurrentEvents,
  handleTrendingNewsRequest,
  parseCurrentEventsHtml,
  parseCurrentEventsLimit,
} from '../src/server';

/**
 * Written to the markup of en.wikipedia.org/wiki/Portal:Current_events (the
 * `Current events` template): one `div.current-events-main.vevent` per day,
 * headings and story lists inside `div.current-events-content`. Not a capture
 * of the live page, which this sandbox cannot reach.
 */
const HTML = `<html><body>
<div class="p-current-events-main">
<div class="current-events-main vevent" id="2026_December_21" role="region" aria-label="December 21">
  <div class="current-events-heading plainlinks" role="heading">
    <div class="current-events-title" role="heading"><span class="summary">December 21, 2026<span class="noprint"> (Monday)</span></span><span style="display:none">&nbsp;(<span class="bday dtstart published updated itvstart">2026-12-21</span>)</span></div>
    <ul class="current-events-navbar editlink noprint"><li><a href="/w/index.php?title=Portal:Current_events/2026_December_21&amp;action=edit">edit</a></li><li><a href="https://en.wikipedia.org/w/index.php?title=Portal:Current_events/2026_December_21&amp;action=history" class="external text">history</a></li></ul>
  </div>
  <div class="current-events-content description">
    <div class="current-events-content-heading" role="heading">Armed conflicts and attacks</div>
    <ul>
      <li><a href="/wiki/Russian_invasion_of_Ukraine" title="Russian invasion of Ukraine">Russian invasion of Ukraine</a>
        <ul>
          <li><a href="/wiki/Kharkiv">Kharkiv</a> is struck by drones, killing three people. <a rel="nofollow" class="external text" href="https://www.reuters.com/world/a">(Reuters)</a> <a rel="nofollow" class="external text" href="https://apnews.com/b">(AP)</a></li>
          <li>Talks resume in <a href="/wiki/Geneva">Geneva</a>. <a rel="nofollow" class="external text" href="https://www.bbc.com/news/c">(BBC News)</a></li>
        </ul>
      </li>
    </ul>
    <div class="current-events-content-heading" role="heading">Disasters and accidents</div>
    <ul>
      <li>A <a href="/wiki/Earthquake">magnitude 6.1 earthquake</a> strikes off the coast of <a href="/wiki/Chile">Chile</a>. <a rel="nofollow" class="external text" href="https://www.usgs.gov/d">(USGS)</a></li>
    </ul>
  </div>
</div>
<div class="current-events-main vevent" id="2026_December_20" role="region">
  <div class="current-events-heading plainlinks" role="heading"><div class="current-events-title"><span class="summary">December 20, 2026</span></div></div>
  <div class="current-events-content description">
    <p><b>Politics and elections</b></p>
    <ul>
      <li><a href="/wiki/2026_Ruritanian_election">2026 Ruritanian election</a>
        <ul>
          <li><a href="/wiki/Ruritania_runoff">Runoff</a>
            <ul><li>Results are announced. <a class="external text" href="https://www.aljazeera.com/e">(Al Jazeera)</a></li></ul>
          </li>
        </ul>
      </li>
    </ul>
  </div>
</div>
</div>
</body></html>`;

describe('parseCurrentEventsHtml', () => {
  const { events } = parseCurrentEventsHtml(HTML);

  it('reads every event, newest day first, skipping the edit/history navbar', () => {
    expect(events).toHaveLength(4);
    expect(events.map((e) => e.date)).toEqual(['2026-12-21', '2026-12-21', '2026-12-21', '2026-12-20']);
  });

  it('separates the sentence from its sources', () => {
    expect(events[0]).toMatchObject({
      category: 'Armed conflicts and attacks',
      story: ['Russian invasion of Ukraine'],
      text: 'Kharkiv is struck by drones, killing three people.',
      sources: [
        { name: 'Reuters', url: 'https://www.reuters.com/world/a' },
        { name: 'AP', url: 'https://apnews.com/b' },
      ],
      wikiUrl: 'https://en.wikipedia.org/wiki/Kharkiv',
    });
  });

  it('keeps events with no story under their category', () => {
    expect(events[2]).toMatchObject({
      category: 'Disasters and accidents',
      story: [],
      text: 'A magnitude 6.1 earthquake strikes off the coast of Chile.',
    });
  });

  it('handles <p><b> headings, the id date fallback and deeper nesting', () => {
    expect(events[3]).toMatchObject({
      date: '2026-12-20',
      category: 'Politics and elections',
      story: ['2026 Ruritanian election', 'Runoff'],
      text: 'Results are announced.',
    });
  });

  it('returns nothing for a page without the template', () => {
    expect(parseCurrentEventsHtml('<html><ul><li>x</li></ul></html>').events).toEqual([]);
  });
});

describe('groupCurrentEvents', () => {
  const { events } = parseCurrentEventsHtml(HTML);

  it('makes one topic per story per day', () => {
    expect(groupCurrentEvents(events).map((g) => [g.topic, g.events.length])).toEqual([
      ['Russian invasion of Ukraine', 2],
      ['Disasters and accidents', 1],
      ['2026 Ruritanian election', 1],
    ]);
  });

  it('stops at the limit', () => {
    expect(groupCurrentEvents(events, 1)).toHaveLength(1);
  });
});

describe('parseCurrentEventsLimit', () => {
  it('defaults and caps', () => {
    expect(parseCurrentEventsLimit(null)).toBe(DEFAULT_CURRENT_EVENTS_LIMIT);
    expect(parseCurrentEventsLimit('abc')).toBe(DEFAULT_CURRENT_EVENTS_LIMIT);
    expect(parseCurrentEventsLimit('7')).toBe(7);
    expect(parseCurrentEventsLimit(10_000)).toBe(MAX_CURRENT_EVENTS_LIMIT);
  });
});

describe('getCurrentEventsHeadlines', () => {
  beforeEach(() => clearCurrentEventsCache());

  it('fetches the portal and answers in the wire shape', async () => {
    const fetchImpl = vi.fn(async () => new Response(HTML)) as unknown as typeof fetch;
    const body = await getCurrentEventsHeadlines({ fetchImpl });
    expect((fetchImpl as any).mock.calls[0][0]).toBe(CURRENT_EVENTS_URL);
    expect(body.source).toBe('current-events');
    expect(body.date).toBe('2026-12-21');
    expect(body.topics[0]).toEqual({
      topic: 'Russian invasion of Ukraine',
      news_count: 2,
      articles: [
        {
          title: 'Kharkiv is struck by drones, killing three people.',
          url: 'https://www.reuters.com/world/a',
          source: 'Reuters, AP',
          published_at: '2026-12-21',
        },
        {
          title: 'Talks resume in Geneva.',
          url: 'https://www.bbc.com/news/c',
          source: 'BBC News',
          published_at: '2026-12-21',
        },
      ],
    });
  });

  it('serves the last good page when a refresh fails', async () => {
    let ok = true;
    const fetchImpl = vi.fn(async () =>
      ok ? new Response(HTML) : new Response('down', { status: 503 })
    ) as unknown as typeof fetch;
    await getCurrentEventsHeadlines({ fetchImpl });
    ok = false;
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 60 * 60 * 1000);
    try {
      const body = await getCurrentEventsHeadlines({ fetchImpl });
      expect(body.topics.length).toBeGreaterThan(0);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('handleTrendingNewsRequest ?source=current-events', () => {
  beforeEach(() => clearCurrentEventsCache());

  it('needs no News API key', async () => {
    const fetchImpl = vi.fn(async () => new Response(HTML)) as unknown as typeof fetch;
    const res = await handleTrendingNewsRequest(
      new Request('https://x.test/?source=current-events&limit=2'),
      { apiKey: undefined, fetchImpl }
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.source).toBe('current-events');
    expect(body.topics).toHaveLength(2);
  });

  it('answers 502 JSON when the portal cannot be read', async () => {
    const fetchImpl = vi.fn(async () => new Response('x', { status: 500 })) as unknown as typeof fetch;
    const res = await handleTrendingNewsRequest(new Request('https://x.test/?source=current-events'), {
      apiKey: undefined,
      fetchImpl,
    });
    expect(res.status).toBe(502);
    expect((await res.json()).error).toMatch(/current events/);
  });
});
