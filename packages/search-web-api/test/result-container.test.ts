import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { ResultContainer } from '../src/search/search-result-container';

const r = (o: Record<string, any>) => o as any;

describe('ResultContainer', () => {
  let c: ResultContainer;
  beforeEach(() => {
    c = new ResultContainer();
  });
  afterEach(() => vi.restoreAllMocks());

  describe('deduplication', () => {
    it('merges the same URL across engines and unions the engine list', () => {
      c.extend('a', [r({ url: 'https://example.com/page', title: 'Page' })]);
      c.extend('b', [r({ url: 'https://example.com/page', title: 'Page', engine: 'b' })]);
      const raw = c.getRawResults();
      expect(raw).toHaveLength(1);
      expect(raw[0]!.engines).toEqual(['a', 'b']);
      expect(raw[0]!.positions).toEqual([1, 1]);
    });

    it('ignores www., trailing slash and case when hashing', () => {
      c.extend('a', [r({ url: 'https://www.Example.com/Page/', title: 'T' })]);
      c.extend('b', [r({ url: 'https://example.com/page', title: 'T' })]);
      expect(c.getRawResults()).toHaveLength(1);
    });

    it('ignores whitespace and case in the title part of the hash', () => {
      c.extend('a', [r({ url: 'https://e.com/x', title: 'Hello World' })]);
      c.extend('b', [r({ url: 'https://e.com/x', title: 'hello   world' })]);
      expect(c.getRawResults()).toHaveLength(1);
    });

    it('keeps different paths or titles separate', () => {
      c.extend('a', [
        r({ url: 'https://e.com/x', title: 'T' }),
        r({ url: 'https://e.com/y', title: 'T' }),
        r({ url: 'https://e.com/x', title: 'Other' }),
      ]);
      expect(c.getRawResults()).toHaveLength(3);
    });

    it('treats query strings as the same page (only host+path hashed)', () => {
      c.extend('a', [r({ url: 'https://e.com/x?a=1', title: 'T' })]);
      c.extend('b', [r({ url: 'https://e.com/x?a=2', title: 'T' })]);
      expect(c.getRawResults()).toHaveLength(1);
    });

    it('falls back to the `link` field when `url` is missing', () => {
      c.extend('a', [r({ link: 'https://e.com/x', title: 'T' })]);
      c.extend('b', [r({ url: 'https://e.com/x', title: 'T' })]);
      expect(c.getRawResults()).toHaveLength(1);
    });

    it('dedupes unparsable URLs by title/content fallback', () => {
      c.extend('a', [r({ url: 'not a url', title: 'Same Title' })]);
      c.extend('b', [r({ url: 'also bad', title: 'same title' })]);
      expect(c.getRawResults()).toHaveLength(1);
    });

    it('does not throw on results with no url, title or content', () => {
      expect(() => c.extend('a', [r({}), r({})])).not.toThrow();
      // both hash to the empty string and collapse together
      expect(c.getRawResults()).toHaveLength(1);
    });

    it('does not duplicate the same engine in engines[]', () => {
      c.extend('a', [r({ url: 'https://e.com/x', title: 'T', engine: 'a' })]);
      c.extend('a', [r({ url: 'https://e.com/x', title: 'T', engine: 'a' })]);
      expect(c.getRawResults()[0]!.engines).toEqual(['a']);
      expect(c.getRawResults()[0]!.positions).toEqual([1, 1]);
    });
  });

  describe('engine attribution', () => {
    // mergeTwoResults() records `other.engine`, not the engineName passed to
    // extend(), so a duplicate from an adapter that omits `engine` is counted in
    // positions[] but never added to engines[]. Un-todo this once fixed.
    it.todo('adds the extend() engine name to engines[] even when the result has no `engine` field');
  });

  describe('merging fields', () => {
    it('prefers longer content and title', () => {
      c.extend('a', [r({ url: 'https://e.com/x', title: 'Short', content: 'tiny' })]);
      c.extend('b', [r({ url: 'https://e.com/x', title: 'Short', content: 'a much longer snippet' })]);
      c.extend('c', [r({ url: 'https://e.com/x', title: 'Short', content: 'mid' })]);
      expect(c.getRawResults()[0]!.content).toBe('a much longer snippet');
    });

    it('fills missing optional fields but does not overwrite existing ones', () => {
      c.extend('a', [r({ url: 'https://e.com/x', title: 'T', author: 'Ann' })]);
      c.extend('b', [
        r({
          url: 'https://e.com/x',
          title: 'T',
          author: 'Bob',
          thumbnail: 't.png',
          img_src: 'i.png',
          publishedDate: '2026-01-01',
        }),
      ]);
      expect(c.getRawResults()[0]).toMatchObject({
        author: 'Ann',
        thumbnail: 't.png',
        img_src: 'i.png',
        publishedDate: '2026-01-01',
      });
    });

    it('upgrades http to https but never downgrades', () => {
      c.extend('a', [r({ url: 'http://e.com/x', title: 'T' })]);
      c.extend('b', [r({ url: 'https://e.com/x', title: 'T' })]);
      expect(c.getRawResults()[0]!.url).toBe('https://e.com/x');

      const d = new ResultContainer();
      d.extend('a', [r({ url: 'https://e.com/x', title: 'T' })]);
      d.extend('b', [r({ url: 'http://e.com/x', title: 'T' })]);
      expect(d.getRawResults()[0]!.url).toBe('https://e.com/x');
    });

    it('defaults priority to normal and keeps the explicit one', () => {
      c.extend('a', [
        r({ url: 'https://e.com/1', title: '1' }),
        r({ url: 'https://e.com/2', title: '2', priority: 'high' }),
      ]);
      expect(c.getRawResults().map((x) => x.priority)).toEqual(['normal', 'high']);
    });
  });

  describe('non-main result types', () => {
    it('routes suggestions, answers and corrections away from main results', () => {
      c.extend('a', [
        r({ suggestion: 'did you mean x' }),
        r({ answer: '42' }),
        r({ correction: 'fixed' }),
        r({ url: 'https://e.com/x', title: 'T' }),
      ]);
      expect([...c.suggestions]).toEqual(['did you mean x']);
      expect(c.answers.get('42')).toEqual({ engine: 'a', answer: '42' });
      expect([...c.corrections]).toEqual(['fixed']);
      expect(c.getRawResults()).toHaveLength(1);
    });

    it('does not count non-main results toward position numbering', () => {
      c.extend('a', [
        r({ suggestion: 's' }),
        r({ url: 'https://e.com/1', title: '1' }),
        r({ answer: 'a' }),
        r({ url: 'https://e.com/2', title: '2' }),
      ]);
      expect(c.getRawResults().map((x) => x.positions)).toEqual([[1], [2]]);
    });

    it('dedupes identical suggestions and answers', () => {
      c.extend('a', [r({ suggestion: 's' }), r({ answer: 'x' })]);
      c.extend('b', [r({ suggestion: 's' }), r({ answer: 'x' })]);
      expect(c.suggestions.size).toBe(1);
      expect(c.answers.get('x')!.engine).toBe('b'); // last writer wins
    });

    it('stores engine_data under the supplied key, defaulting to "data"', () => {
      c.extend('a', [r({ engine_data: 1, key: 'k' }), r({ engine_data: 2 })]);
      expect(c.engineData).toEqual({ a: { k: 1, data: 2 } });
    });

    it('lets onResult veto results before any routing', () => {
      c.onResult = (res) => res.title !== 'drop';
      c.extend('a', [
        r({ url: 'https://e.com/1', title: 'drop' }),
        r({ suggestion: 's', title: 'drop' }),
        r({ url: 'https://e.com/2', title: 'keep' }),
      ]);
      expect(c.getRawResults()).toHaveLength(1);
      expect(c.suggestions.size).toBe(0);
    });
  });

  describe('infoboxes', () => {
    it('appends infoboxes without an id as separate entries', () => {
      c.extend('a', [r({ infobox: 'A' }), r({ infobox: 'A' })]);
      expect(c.infoboxes).toHaveLength(2);
    });

    it('merges infoboxes with the same id', () => {
      c.extend('a', [
        r({
          infobox: 'X',
          id: 'q1',
          content: 'short',
          urls: [{ url: 'u1', title: 'one' }],
          attributes: [{ label: 'born', value: '1' }],
        }),
      ]);
      c.extend('b', [
        r({
          infobox: 'X',
          id: 'q1',
          content: 'a longer description',
          img_src: 'pic.png',
          urls: [{ url: 'u1', title: 'dup' }, { url: 'u2', title: 'two' }],
          attributes: [{ label: 'born', value: '2' }, { label: 'died', value: '3' }],
        }),
      ]);
      expect(c.infoboxes).toHaveLength(1);
      const ib = c.infoboxes[0]!;
      expect([...ib.engines]).toEqual(['a', 'b']);
      expect(ib.content).toBe('a longer description');
      expect(ib.img_src).toBe('pic.png');
      expect(ib.urls!.map((u) => u.url)).toEqual(['u1', 'u2']);
      expect(ib.attributes!.map((a) => a.label)).toEqual(['born', 'died']);
    });

    it('does not shrink existing content when merging', () => {
      c.extend('a', [r({ infobox: 'X', id: '1', content: 'long content' })]);
      c.extend('b', [r({ infobox: 'X', id: '1', content: 'x' })]);
      expect(c.infoboxes[0]!.content).toBe('long content');
    });

    it('keeps infoboxes with different ids apart', () => {
      c.extend('a', [r({ infobox: 'X', id: '1' }), r({ infobox: 'X', id: '2' })]);
      expect(c.infoboxes).toHaveLength(2);
    });
  });

  describe('scoring', () => {
    it('gives normal-priority results 1/position decay', () => {
      c.extend('a', [
        r({ url: 'https://e.com/1', title: '1' }),
        r({ url: 'https://e.com/2', title: '2' }),
        r({ url: 'https://e.com/3', title: '3' }),
      ]);
      c.close();
      expect(c.getRawResults().map((x) => x.score)).toEqual([1, 1 / 2, 1 / 3]);
    });

    it('rewards agreement between engines (weight scales with positions)', () => {
      c.extend('a', [r({ url: 'https://e.com/x', title: 'T' })]);
      c.extend('b', [r({ url: 'https://e.com/x', title: 'T' })]);
      c.close();
      // weight = 1*1*2 positions = 2; score = 2/1 + 2/1
      expect(c.getRawResults()[0]!.score).toBe(4);
    });

    it('applies engine and category weights', () => {
      c.setEngineWeights({ a: 3 });
      c.setCategoryWeights({ news: 2 });
      c.extend('a', [r({ url: 'https://e.com/x', title: 'T', category: 'news' })]);
      c.close();
      expect(c.getRawResults()[0]!.score).toBe(6);
    });

    it('falls back to weight 1 for a zero or missing weight', () => {
      c.setEngineWeights({ a: 0 });
      c.extend('a', [r({ url: 'https://e.com/x', title: 'T' })]);
      c.close();
      expect(c.getRawResults()[0]!.score).toBe(1);
    });

    it('scores low priority as 0 and high priority as full weight per position', () => {
      c.extend('a', [
        r({ url: 'https://e.com/lo', title: 'lo', priority: 'low' }),
        r({ url: 'https://e.com/hi', title: 'hi', priority: 'high' }),
      ]);
      c.close();
      const [lo, hi] = c.getRawResults();
      expect(lo!.score).toBe(0);
      expect(hi!.score).toBe(1);
    });

    it('orders results by score descending', () => {
      c.extend('a', [
        r({ url: 'https://e.com/first', title: 'first' }),
        r({ url: 'https://e.com/second', title: 'second' }),
      ]);
      c.extend('b', [
        r({ url: 'https://e.com/second', title: 'second' }),
      ]);
      const urls = c.getOrderedResults().map((x) => x.url);
      expect(urls).toEqual(['https://e.com/second', 'https://e.com/first']);
    });
  });

  describe('close / lifecycle', () => {
    it('ignores extend() after close and warns', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      c.close();
      c.extend('a', [r({ url: 'https://e.com/x', title: 'T' })]);
      expect(c.getRawResults()).toHaveLength(0);
      expect(warn).toHaveBeenCalled();
    });

    it('close() is idempotent and does not rescore', () => {
      c.extend('a', [r({ url: 'https://e.com/x', title: 'T' })]);
      c.close();
      c.setEngineWeights({ a: 10 });
      c.close();
      expect(c.getRawResults()[0]!.score).toBe(1);
    });

    it('getOrderedResults closes the container implicitly and caches', () => {
      c.extend('a', [r({ url: 'https://e.com/x', title: 'T' })]);
      const first = c.getOrderedResults();
      expect(first[0]!.score).toBe(1);
      expect(c.getOrderedResults()).toBe(first);
    });

    it('returns an empty list when there are no results', () => {
      expect(c.getOrderedResults()).toEqual([]);
    });

    it('rejects unresponsive engines and timings after close', () => {
      const err = vi.spyOn(console, 'error').mockImplementation(() => {});
      c.close();
      c.addUnresponsiveEngine('a', 'timeout');
      c.addTiming('a', 1, 2);
      expect(c.unresponsiveEngines.size).toBe(0);
      expect(c.timings).toEqual([]);
      expect(err).toHaveBeenCalledTimes(2);
    });

    it('records unresponsive engines and timings before close', () => {
      c.addUnresponsiveEngine('a', 'timeout', true);
      c.addTiming('a', 100, 40);
      c.close();
      expect([...c.unresponsiveEngines]).toEqual([
        { engine: 'a', errorType: 'timeout', suspended: true },
      ]);
      expect(c.getTimings()).toEqual([{ engine: 'a', total: 100, load: 40 }]);
    });

    it('getTimings and getNumberOfResults return empty values before close', () => {
      const err = vi.spyOn(console, 'error').mockImplementation(() => {});
      expect(c.getTimings()).toEqual([]);
      expect(c.getNumberOfResults()).toBe(0);
      expect(err).toHaveBeenCalledTimes(2);
    });
  });

  describe('getNumberOfResults', () => {
    it('is 0 when no engine reported a total', () => {
      c.close();
      expect(c.getNumberOfResults()).toBe(0);
    });

    it('floors the average of reported totals', () => {
      c.extend('a', [r({ number_of_results: 1000 })]);
      c.extend('b', [r({ number_of_results: 1001 })]);
      c.close();
      expect(c.getNumberOfResults()).toBe(1000);
    });

    it('is 0 when the average is below the actual result count', () => {
      c.extend('a', [
        r({ number_of_results: 1 }),
        r({ url: 'https://e.com/1', title: '1' }),
        r({ url: 'https://e.com/2', title: '2' }),
      ]);
      c.close();
      expect(c.getNumberOfResults()).toBe(0);
    });
  });

  describe('category grouping', () => {
    it('clusters same-category results together', () => {
      c.extend('a', [
        r({ url: 'https://e.com/1', title: '1', category: 'news' }),
        r({ url: 'https://e.com/2', title: '2', category: 'web' }),
        r({ url: 'https://e.com/3', title: '3', category: 'news' }),
      ]);
      const cats = c.getOrderedResults().map((x) => x.category);
      // the second news item is pulled up next to the first
      expect(cats).toEqual(['news', 'news', 'web']);
    });

    it('separates results with images from those without', () => {
      c.extend('a', [
        r({ url: 'https://e.com/1', title: '1' }),
        r({ url: 'https://e.com/2', title: '2', thumbnail: 't.png' }),
        r({ url: 'https://e.com/3', title: '3' }),
      ]);
      const titles = c.getOrderedResults().map((x) => x.title);
      expect(titles).toEqual(['1', '3', '2']);
    });

    it('caps a group at 8 pulled-forward results', () => {
      const items = [r({ url: 'https://e.com/n0', title: 'n0', category: 'news' })];
      items.push(r({ url: 'https://e.com/w', title: 'w', category: 'web' }));
      for (let i = 1; i <= 10; i++) {
        items.push(r({ url: `https://e.com/n${i}`, title: `n${i}`, category: 'news' }));
      }
      c.extend('a', items);
      const cats = c.getOrderedResults().map((x) => x.category);
      expect(cats).toHaveLength(12);
      // news group: the leader + 8 pulled forward before 'web'; remaining 2 stay after.
      expect(cats.indexOf('web')).toBe(9);
    });
  });

  describe('getStats', () => {
    it('returns zeros for an empty container without NaN', () => {
      c.close();
      expect(c.getStats()).toMatchObject({
        totalResults: 0,
        averageScore: 0,
        engineCoverage: 0,
        duplicatesMerged: 0,
        categories: [],
      });
    });

    it('summarises results and metadata', () => {
      c.paging = true;
      c.extend('a', [
        r({ url: 'https://e.com/x', title: 'T', category: 'web' }),
        r({ url: 'https://e.com/y', title: 'Y' }),
        r({ suggestion: 's' }),
        r({ answer: 'a' }),
        r({ correction: 'c' }),
        r({ infobox: 'i' }),
      ]);
      c.extend('b', [r({ url: 'https://e.com/x', title: 'T', engine: 'b' })]);
      c.addUnresponsiveEngine('z', 'down');
      c.close();
      const s = c.getStats();
      expect(s).toMatchObject({
        totalResults: 2,
        engineCoverage: 1.5,
        duplicatesMerged: 1,
        categories: ['web'],
        suggestions: 1,
        answers: 1,
        corrections: 1,
        infoboxes: 1,
        unresponsiveEngines: 1,
        paging: true,
      });
    });
  });
});
