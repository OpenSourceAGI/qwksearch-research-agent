/**
 * @fileoverview The "hckr news" provider: the most-upvoted Hacker News stories
 * of the last day or two, read from hckrnews.com ("hckr news — an unofficial
 * alternative Hacker News interface") with a cheerio parser.
 *
 * ## Which site, which URL
 *
 * The site calls itself "hckr news" but lives at **hckrnews.com**; the name
 * `hckr.news` does not resolve in DNS (authoritative NXDOMAIN from the `.news`
 * registry, checked 2026-11-29), so every fetch and every relative-link
 * resolution here goes through `HCKR_URL`.
 *
 * ## What the live page really looks like (verified 2026-11-29)
 *
 * The page is server-rendered: `GET /` answers with every entry already in the
 * HTML (two `ul.entries#YYYYMMDD` lists, ~110 `li.entry`), so a plain fetch is
 * enough and no JSON endpoint is needed. The site's own script re-reads that
 * markup, and its "top 10 / top 20 / top 50% / homepage / all" filter buttons
 * only hide rows client-side. Contrary to what an earlier scraper assumed, no
 * `li` carries `display:none` in the delivered HTML; the only inline
 * `display:none` is the empty settings panel.
 *
 * - `li.entry#<hn id>` holds `a.hn` (the HN discussion link, with a
 *   `data-date` unix timestamp, `span.comments`, `span.points`) and `a.link`
 *   (the article link, title text plus `span.source` "(domain)").
 * - `span.points.homepage` marks a story that reached the HN front page.
 * - `a.link` and `a.hn` carry a type class (always `story` in the capture;
 *   the site's script also knows `job`) and, for flagged/removed items, a
 *   `dead` class. The `li` itself never carries `dead`, so reading the class
 *   off the `li` finds none. Dead rows have the literal title "undefined",
 *   no source, and point at the HN item.
 *
 * ## The selection
 *
 * The live "top N" button is a points threshold scaled by how many days the
 * page spans (about N rows per day). A widget wants a fixed-size list, so
 * `selectTopStories` instead returns the top `limit` (default 20, the live
 * page's "top 20" size) by points across the whole page, newest first on a
 * tie, with dead rows, jobs and duplicate ids dropped, then orders them by
 * points. The page only ever spans the last ~36 hours, so "top by points" is
 * "top of the last day or so".
 *
 * The answer uses the widget's existing wire shape: one "topic" per story,
 * named after its domain, holding that story as its only article.
 */
import { load } from 'cheerio/slim';
import type { TrendingNewsWireArticle, TrendingNewsWireResponse } from './index';

export const HCKR_URL = 'https://hckrnews.com/';
export const HCKR_SOURCE = 'hckr';

/** The live page's "top 20" size. */
export const DEFAULT_HCKR_LIMIT = 20;
export const MAX_HCKR_LIMIT = 50;

/** How long the parsed page is reused before it is fetched again. */
export const HCKR_CACHE_MS = 5 * 60 * 1000;

const PAGE_TIMEOUT_MS = 8_000;
const USER_AGENT =
  'Mozilla/5.0 (compatible; trending-news-api; +https://github.com/OpenSourceAGI/qwksearch-research-agent)';

export interface HckrEntry {
  /** Hacker News item id. */
  id: string;
  title: string;
  /** Absolute article URL (a self post points at its HN item). */
  url: string | null;
  /** Article domain without `www.`, e.g. `github.com`. */
  source: string | null;
  points: number | null;
  comments: number | null;
  /** Absolute HN discussion URL. */
  hnUrl: string | null;
  /** ISO 8601 post time, from the row's `data-date`. */
  postedAt: string | null;
  postedUnix: number | null;
  /** True when the story is, or was, on the HN front page. */
  onHomepage: boolean;
  /** Flagged or removed; its title is the literal "undefined". */
  isDead: boolean;
  /** `story`, `job`, ... — the type class on the row's links. */
  type: string;
  /** `YYYY-MM-DD` of the `ul.entries` list holding the row. */
  day: string | null;
}

export interface HckrPage {
  /** Rows in page order (newest first). */
  entries: HckrEntry[];
}

const LINK_CLASS_NOISE = new Set(['', 'link', 'hn', 'span3', 'span15', 'offset3', 'dead']);

function toInt(text: string | undefined): number | null {
  if (!text) return null;
  const n = parseInt(text.replace(/[^\d-]/g, ''), 10);
  return Number.isNaN(n) ? null : n;
}

function clean(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function formatDay(id: string | undefined): string | null {
  if (!id || !/^\d{8}$/.test(id)) return null;
  return `${id.slice(0, 4)}-${id.slice(4, 6)}-${id.slice(6, 8)}`;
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

function hostOf(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

function hasClass(classAttr: string | undefined, name: string): boolean {
  return (classAttr ?? '').split(/\s+/).includes(name);
}

/**
 * Parses hckrnews.com's HTML into rows, in page order. Relative links are
 * resolved against `baseUrl`. Rows without an article link are skipped.
 */
export function parseHckrHtml(html: string, baseUrl: string = HCKR_URL): HckrPage {
  const $ = load(html);
  const entries: HckrEntry[] = [];

  $('ul.entries').each((_, ul) => {
    const day = formatDay($(ul).attr('id'));

    $(ul)
      .children('li.entry')
      .each((__, li) => {
        const $li = $(li);
        const $link = $li.find('a.link').first();
        if (!$link.length) return;
        const $hn = $li.find('a.hn').first();

        const linkClass = $link.attr('class');
        const hnClass = $hn.attr('class');
        const isDead =
          hasClass($li.attr('class'), 'dead') || hasClass(linkClass, 'dead') || hasClass(hnClass, 'dead');

        const $title = $link.clone();
        $title.find('span.source').remove();
        const title = clean($title.text());

        const url = resolveUrl($link.attr('href'), baseUrl);
        const hnUrl = resolveUrl($hn.attr('href'), baseUrl);
        const sourceText = clean($link.find('span.source').first().text()).replace(/^\(|\)$/g, '');
        const source = sourceText ? sourceText.replace(/^www\./, '') : hostOf(url);

        const unix = toInt($hn.attr('data-date'));
        const type =
          (linkClass ?? hnClass ?? '').split(/\s+/).find((c) => !LINK_CLASS_NOISE.has(c)) ?? 'story';

        entries.push({
          id: $li.attr('id') ?? hnUrl?.match(/id=(\d+)/)?.[1] ?? '',
          title,
          url,
          source,
          points: toInt($li.find('span.points').first().text()),
          comments: toInt($li.find('span.comments').first().text()),
          hnUrl,
          postedUnix: unix,
          postedAt: unix ? new Date(unix * 1000).toISOString() : null,
          onHomepage: $li.find('span.points.homepage').length > 0,
          isDead,
          type,
          day,
        });
      });
  });

  return { entries };
}

export function parseHckrLimit(raw: string | number | null | undefined): number {
  const value = typeof raw === 'string' ? Number(raw) : raw;
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return DEFAULT_HCKR_LIMIT;
  return Math.min(MAX_HCKR_LIMIT, Math.floor(value));
}

/**
 * The `limit` stories with the most points: dead rows, jobs, rows with no
 * usable title or link and repeated ids are dropped; ties go to the newer
 * story. The result is ordered by points, highest first.
 */
export function selectTopStories(entries: HckrEntry[], limit: number = DEFAULT_HCKR_LIMIT): HckrEntry[] {
  const seen = new Set<string>();
  const live = entries.filter((e) => {
    if (e.isDead || e.type === 'job') return false;
    if (!e.url || !e.title || e.title === 'undefined') return false;
    if (e.id) {
      if (seen.has(e.id)) return false;
      seen.add(e.id);
    }
    return true;
  });
  return live
    .sort((a, b) => (b.points ?? 0) - (a.points ?? 0) || (b.postedUnix ?? 0) - (a.postedUnix ?? 0))
    .slice(0, limit);
}

/** Fetches and parses hckrnews.com's front page. */
export async function fetchHckrPage(options: { fetchImpl?: typeof fetch } = {}): Promise<HckrPage> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const res = await fetchImpl(HCKR_URL, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' },
    signal: AbortSignal.timeout(PAGE_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Failed to fetch hckrnews.com: ${res.status}`);
  return parseHckrHtml(await res.text(), res.url || HCKR_URL);
}

let cached: { at: number; page: HckrPage } | undefined;
let inFlight: Promise<HckrPage> | undefined;

/** Clears the in-memory page cache (for tests). */
export function clearHckrCache(): void {
  cached = undefined;
  inFlight = undefined;
}

/**
 * The parsed page, reused for `HCKR_CACHE_MS` and shared between concurrent
 * callers. A failed fetch falls back to the last good page when there is one,
 * however old, rather than blanking the widget.
 */
async function getHckrPage(fetchImpl?: typeof fetch): Promise<HckrPage> {
  const now = Date.now();
  if (cached && now - cached.at < HCKR_CACHE_MS) return cached.page;
  if (inFlight) return inFlight;

  inFlight = fetchHckrPage({ fetchImpl })
    .then((page) => {
      if (page.entries.length === 0) throw new Error('hckrnews.com returned no entries');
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

/** The top stories in the widget's wire shape: one topic per story. */
export async function getHckrHeadlines(
  options: { limit?: number; fetchImpl?: typeof fetch } = {}
): Promise<TrendingNewsWireResponse> {
  const limit = parseHckrLimit(options.limit);
  const page = await getHckrPage(options.fetchImpl);
  const stories = selectTopStories(page.entries, limit);

  return {
    source: HCKR_SOURCE,
    date: new Date().toISOString().slice(0, 10),
    topics: stories.map((story) => {
      const article: TrendingNewsWireArticle = {
        title: story.title,
        url: story.url ?? undefined,
        source: story.source ?? undefined,
        published_at: story.postedAt ?? undefined,
        points: story.points ?? undefined,
        comments: story.comments ?? undefined,
        discussion_url: story.hnUrl ?? undefined,
      };
      return { topic: story.source ?? 'Hacker News', news_count: 1, articles: [article] };
    }),
  };
}
