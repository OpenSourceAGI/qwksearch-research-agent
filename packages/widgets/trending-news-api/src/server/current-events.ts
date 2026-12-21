/**
 * @fileoverview The "Wikipedia current events" provider: the dated news
 * summaries editors keep on https://en.wikipedia.org/wiki/Portal:Current_events,
 * parsed with cheerio.
 *
 * ## What the page looks like
 *
 * The portal transcludes the last seven daily pages ("Portal:Current
 * events/2026 December 21"), newest first. Each day is a
 * `div.current-events-main` (also classed `vevent`) whose id is the day, e.g.
 * `2026_December_21`, and which carries the ISO date in a hidden
 * `span.bday`. Inside it, `div.current-events-content` holds, in order:
 *
 * - a category heading ("Armed conflicts and attacks", "Disasters and
 *   accidents", ...) — a `div.current-events-content-heading`, or on older
 *   copies a `<p><b>…</b></p>`;
 * - a `ul` of stories. A story `li` names the ongoing topic with a wiki link
 *   ("Russian invasion of Ukraine") and nests a `ul` of events; an event `li`
 *   is one sentence ending in its sources as external links, "(Reuters)
 *   (AP)". Events can also sit directly under the category, or nest a level
 *   deeper under a sub-story.
 *
 * The parser does not depend on the list depth: any `li` whose own text (its
 * nested lists left out) holds an external link is an event, and the wiki
 * link text of the `li`s around it is its story path.
 *
 * ## The wire shape
 *
 * One "topic" per story per day, named after the story (or the category, for
 * an event with no story above it), holding its events as articles. Each
 * article's title is the event sentence without its source links, its `url`
 * is the first source, `source` the source names, and `published_at` the day.
 */
import { load } from 'cheerio/slim';
import type { CheerioAPI } from 'cheerio/slim';
import type { TrendingNewsWireArticle, TrendingNewsWireResponse } from './wire';

export const CURRENT_EVENTS_URL = 'https://en.wikipedia.org/wiki/Portal:Current_events';
export const CURRENT_EVENTS_SOURCE = 'current-events';

/** Stories to return by default. */
export const DEFAULT_CURRENT_EVENTS_LIMIT = 25;
export const MAX_CURRENT_EVENTS_LIMIT = 80;

/** How long the parsed page is reused before it is fetched again. */
export const CURRENT_EVENTS_CACHE_MS = 10 * 60 * 1000;

const PAGE_TIMEOUT_MS = 8_000;
/** Wikimedia asks automated clients for a descriptive User-Agent. */
const USER_AGENT =
  'trending-news-api/1.0 (+https://github.com/OpenSourceAGI/qwksearch-research-agent)';

/** One source link at the end of an event, e.g. "(Reuters)". */
export interface CurrentEventSource {
  name: string;
  url: string;
}

/** One dated news summary from the portal. */
export interface CurrentEvent {
  /** `YYYY-MM-DD`. */
  date: string | null;
  /** e.g. "Armed conflicts and attacks"; null before the first heading. */
  category: string | null;
  /** Wiki-linked story names around the event, outermost first. */
  story: string[];
  /** The event sentence without its source links. */
  text: string;
  sources: CurrentEventSource[];
  /** Absolute URL of the first wiki link in the sentence, if any. */
  wikiUrl: string | null;
}

export interface CurrentEventsPage {
  /** Events in page order (newest day first). */
  events: CurrentEvent[];
}

const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];

function clean(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;:!?])/g, '$1')
    .replace(/\(\s*\)/g, '')
    .trim();
}

function resolveUrl(href: string | undefined, baseUrl: string): string | null {
  if (!href) return null;
  try {
    const url = new URL(href.trim(), baseUrl);
    return /^https?:$/.test(url.protocol) ? url.toString() : null;
  } catch {
    return null;
  }
}

/** `2026_December_21` → `2026-12-21`. */
function dateFromId(id: string | undefined): string | null {
  const m = /^(\d{4})_([A-Za-z]+)_(\d{1,2})$/.exec(id ?? '');
  if (!m) return null;
  const month = MONTHS.indexOf(m[2].toLowerCase());
  if (month < 0) return null;
  return `${m[1]}-${String(month + 1).padStart(2, '0')}-${m[3].padStart(2, '0')}`;
}

/** Day of a `div.current-events-main`: the hidden ISO date, else its id. */
function dayOf($: CheerioAPI, day: Parameters<CheerioAPI>[0]): string | null {
  const iso = $(day).find('.bday, .dtstart').first().text().trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  return dateFromId($(day).attr('id'));
}

/** True for a link that leaves Wikipedia — an event's source. */
function isSourceLink(href: string | undefined, classAttr: string | undefined): boolean {
  if (!href) return false;
  if (/\bexternal\b/.test(classAttr ?? '')) return true;
  if (!/^(https?:)?\/\//i.test(href)) return false;
  return !/^(https?:)?\/\/([a-z-]+\.)*(wikipedia|wikimedia|wikidata|wiktionary)\.org/i.test(href);
}

/**
 * Parses the portal's HTML into events, in page order. Relative wiki links
 * are resolved against `baseUrl`.
 */
export function parseCurrentEventsHtml(html: string, baseUrl: string = CURRENT_EVENTS_URL): CurrentEventsPage {
  const $ = load(html);
  const events: CurrentEvent[] = [];

  let days = $('div.current-events-main');
  if (!days.length) days = $('.vevent');

  days.each((_, day) => {
    const date = dayOf($, day);
    let content = $(day).find('.current-events-content').first();
    if (!content.length) content = $(day).find('.description').first();
    if (!content.length) return;

    let category: string | null = null;

    const walk = (ul: Parameters<CheerioAPI>[0], story: string[]) => {
      $(ul)
        .children('li')
        .each((__, li) => {
          const $own = $(li).clone();
          $own.children('ul, ol').remove();

          const sources: CurrentEventSource[] = [];
          $own.find('a').each((___, a) => {
            const href = $(a).attr('href');
            if (!isSourceLink(href, $(a).attr('class'))) return;
            const url = resolveUrl(href, baseUrl);
            const name = clean($(a).text()).replace(/^\(|\)$/g, '').trim();
            if (url) sources.push({ name: name || new URL(url).hostname.replace(/^www\./, ''), url });
            $(a).remove();
          });

          const wikiHref = $own
            .find('a')
            .toArray()
            .map((a) => $(a).attr('href'))
            .find((href) => href && !isSourceLink(href, undefined));
          const text = clean($own.text());

          if (sources.length && text) {
            events.push({
              date,
              category,
              story,
              text,
              sources,
              wikiUrl: resolveUrl(wikiHref, baseUrl),
            });
          }

          const nested = $(li).children('ul, ol');
          if (nested.length) {
            // A story line is its topic name; an event line with sub-events
            // is still the context they belong to.
            const name = text && !sources.length ? text : null;
            const next = name ? [...story, name] : story;
            nested.each((___, child) => walk(child, next));
          }
        });
    };

    content.children().each((_, node) => {
      const tag = (node as { tagName?: string }).tagName?.toLowerCase();
      if (tag === 'ul' || tag === 'ol') {
        walk(node, []);
        return;
      }
      const heading = clean($(node).text());
      if (heading) category = heading;
    });
  });

  return { events };
}

export function parseCurrentEventsLimit(raw: string | number | null | undefined): number {
  const value = typeof raw === 'string' ? Number(raw) : raw;
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return DEFAULT_CURRENT_EVENTS_LIMIT;
  return Math.min(MAX_CURRENT_EVENTS_LIMIT, Math.floor(value));
}

/** Fetches and parses the portal. */
export async function fetchCurrentEventsPage(
  options: { fetchImpl?: typeof fetch } = {}
): Promise<CurrentEventsPage> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const res = await fetchImpl(CURRENT_EVENTS_URL, {
    headers: { 'User-Agent': USER_AGENT, 'Api-User-Agent': USER_AGENT, Accept: 'text/html' },
    signal: AbortSignal.timeout(PAGE_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Failed to fetch Wikipedia current events: ${res.status}`);
  return parseCurrentEventsHtml(await res.text(), res.url || CURRENT_EVENTS_URL);
}

let cached: { at: number; page: CurrentEventsPage } | undefined;
let inFlight: Promise<CurrentEventsPage> | undefined;

/** Clears the in-memory page cache (for tests). */
export function clearCurrentEventsCache(): void {
  cached = undefined;
  inFlight = undefined;
}

/**
 * The parsed page, reused for `CURRENT_EVENTS_CACHE_MS` and shared between
 * concurrent callers. A failed fetch falls back to the last good page.
 */
async function getCurrentEventsPage(fetchImpl?: typeof fetch): Promise<CurrentEventsPage> {
  const now = Date.now();
  if (cached && now - cached.at < CURRENT_EVENTS_CACHE_MS) return cached.page;
  if (inFlight) return inFlight;

  inFlight = fetchCurrentEventsPage({ fetchImpl })
    .then((page) => {
      if (page.events.length === 0) throw new Error('Wikipedia current events returned no events');
      cached = { at: Date.now(), page };
      return page;
    })
    .catch((error) => {
      if (cached) return cached.page;
      throw error;
    })
    .finally(() => {
      inFlight = undefined;
    });
  return inFlight;
}

/** Events grouped into one topic per story per day, in page order. */
export function groupCurrentEvents(events: CurrentEvent[], limit: number = DEFAULT_CURRENT_EVENTS_LIMIT) {
  const groups = new Map<string, { topic: string; date: string | null; events: CurrentEvent[] }>();
  for (const event of events) {
    const topic = event.story[0] ?? event.category ?? 'Current events';
    const key = `${event.date}\u0000${event.category}\u0000${topic}`;
    let group = groups.get(key);
    if (!group) {
      if (groups.size >= limit) continue;
      group = { topic, date: event.date, events: [] };
      groups.set(key, group);
    }
    group.events.push(event);
  }
  return [...groups.values()];
}

/** The portal's stories in the widget's wire shape. */
export async function getCurrentEventsHeadlines(
  options: { limit?: number; fetchImpl?: typeof fetch } = {}
): Promise<TrendingNewsWireResponse> {
  const limit = parseCurrentEventsLimit(options.limit);
  const page = await getCurrentEventsPage(options.fetchImpl);
  const groups = groupCurrentEvents(page.events, limit);

  return {
    source: CURRENT_EVENTS_SOURCE,
    date: page.events[0]?.date ?? new Date().toISOString().slice(0, 10),
    topics: groups.map((group) => ({
      topic: group.topic,
      news_count: group.events.length,
      articles: group.events.map((event): TrendingNewsWireArticle => ({
        title: event.text,
        url: event.sources[0]?.url ?? event.wikiUrl ?? undefined,
        source: event.sources.map((s) => s.name).join(', ') || 'Wikipedia',
        published_at: event.date ?? undefined,
      })),
    })),
  };
}
