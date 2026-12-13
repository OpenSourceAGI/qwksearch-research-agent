/**
 * @fileoverview Unit tests for normalizing and validating the model's citation reply.
 */
import { describe, expect, it } from 'vitest';
import { appearsIn, clamp01, normalizeDate, parseCitationReply } from '../src/llm/parse-reply';

const year = new Date().getUTCFullYear();

describe('clamp01', () => {
  it('clamps out-of-range numbers', () => {
    expect(clamp01(2)).toBe(1);
    expect(clamp01(-3)).toBe(0);
    expect(clamp01(0.42)).toBe(0.42);
  });
  it('coerces numeric strings and rejects junk', () => {
    expect(clamp01('0.5')).toBe(0.5);
    expect(clamp01('abc')).toBe(0);
    expect(clamp01(NaN)).toBe(0);
    expect(clamp01(Infinity)).toBe(0);
    expect(clamp01(undefined)).toBe(0);
    expect(clamp01(null)).toBe(0);
  });
});

describe('normalizeDate', () => {
  it('keeps year, year-month and full dates', () => {
    expect(normalizeDate('2020')).toBe('2020');
    expect(normalizeDate('2020-05')).toBe('2020-05');
    expect(normalizeDate('2020-05-17')).toBe('2020-05-17');
  });
  it('drops a time suffix on a full date', () => {
    expect(normalizeDate('2020-05-17T10:00:00Z')).toBe('2020-05-17');
  });
  it('rejects invalid months and days', () => {
    expect(normalizeDate('2020-13')).toBeUndefined();
    expect(normalizeDate('2020-00')).toBeUndefined();
    expect(normalizeDate('2021-02-30')).toBeUndefined();
    expect(normalizeDate('2020-04-31')).toBeUndefined();
  });
  it('accepts a leap day only in leap years', () => {
    expect(normalizeDate('2020-02-29')).toBe('2020-02-29');
    expect(normalizeDate('2019-02-29')).toBeUndefined();
  });
  it('rejects implausible years', () => {
    expect(normalizeDate('1399')).toBeUndefined();
    expect(normalizeDate('1400')).toBe('1400');
    expect(normalizeDate(String(year + 1))).toBe(String(year + 1));
    expect(normalizeDate(String(year + 2))).toBeUndefined();
  });
  it('rejects non-date input', () => {
    expect(normalizeDate('May 2020')).toBeUndefined();
    expect(normalizeDate('')).toBeUndefined();
    expect(normalizeDate(undefined)).toBeUndefined();
    expect(normalizeDate(2020)).toBeUndefined();
    expect(normalizeDate('unknown')).toBeUndefined();
    expect(normalizeDate('n/a')).toBeUndefined();
  });
});

describe('appearsIn', () => {
  it('ignores case, punctuation and spacing', () => {
    expect(appearsIn("O'Brien", 'by Conan  o brien, staff')).toBe(true);
  });
  it('is false for empty or missing needles', () => {
    expect(appearsIn(undefined, 'text')).toBe(false);
    expect(appearsIn('', 'text')).toBe(false);
    expect(appearsIn('!!!', 'text')).toBe(false);
  });
  it('works with non-latin letters', () => {
    expect(appearsIn('Müller', 'Von Hans MÜLLER')).toBe(true);
    expect(appearsIn('山田', '著者: 山田 太郎')).toBe(true);
  });
  it('is false when absent', () => {
    expect(appearsIn('Smith', 'Jones wrote this')).toBe(false);
  });
});

const page = {
  pageText: 'By Jane Doe, PhD. Jane Doe is a professor of biology at Example University. Published in The Journal.',
  url: 'https://example.com/a',
  accessedDate: '2026-01-01',
};
const noPartial = {} as any;

const goodReply = () => ({
  sourceType: 'journal-article',
  title: { value: 'A Title', confidence: 0.9 },
  containerTitle: { value: 'The Journal', confidence: 0.9 },
  publisher: { value: 'Pub', confidence: 0.8 },
  publishedDate: { value: '2020-05-17', confidence: 0.9 },
  doi: { value: 'https://doi.org/10.1000/xyz', confidence: 0.9 },
  authors: {
    confidence: 0.9,
    items: [{ given: 'Jane', family: 'Doe', confidence: 0.9 }],
  },
});

describe('parseCitationReply', () => {
  it('handles a non-object reply by flagging every required field', () => {
    for (const bad of [null, undefined, 'x', 42, []]) {
      const out = parseCitationReply(bad, page, noPartial, 0.6);
      expect(out.citation.sourceType).toBe('webpage');
      expect(out.citation.authors).toEqual([]);
      const fields = out.needsReview.map((i) => i.field);
      expect(fields).toEqual(expect.arrayContaining(['authors', 'title', 'publishedDate']));
    }
  });

  it('parses a good reply and strips the DOI URL prefix', () => {
    const out = parseCitationReply(goodReply(), page, noPartial, 0.6);
    expect(out.citation.doi).toBe('10.1000/xyz');
    expect(out.citation.sourceType).toBe('journal-article');
    expect(out.citation.authors[0].name).toBe('Jane Doe');
    expect(out.citation.url).toBe(page.url);
    expect(out.citation.accessedDate).toBe(page.accessedDate);
    expect(out.needsReview).toEqual([]);
  });

  it('strips "doi:" prefixes and other doi.org hosts', () => {
    const r = goodReply();
    r.doi.value = 'doi: 10.1/abc';
    expect(parseCitationReply(r, page, noPartial, 0.6).citation.doi).toBe('10.1/abc');
    r.doi.value = 'http://dx.doi.org/10.2/def';
    expect(parseCitationReply(r, page, noPartial, 0.6).citation.doi).toBe('10.2/def');
  });

  it('falls back to webpage for an unknown source type', () => {
    const r: any = goodReply();
    r.sourceType = 'spaceship';
    expect(parseCitationReply(r, page, noPartial, 0.6).citation.sourceType).toBe('webpage');
  });

  it('strips markup and "null"-like placeholder strings', () => {
    const r: any = goodReply();
    r.title.value = '  <b>Bold</b>   Title\n';
    r.publisher.value = 'None';
    r.volume = { value: 'N/A', confidence: 1 };
    const out = parseCitationReply(r, page, noPartial, 0.6);
    expect(out.citation.title).toBe('Bold Title');
    expect(out.citation.publisher).toBeUndefined();
    expect(out.citation.volume).toBeUndefined();
  });

  it('caps long titles', () => {
    const r: any = goodReply();
    r.title.value = 'x'.repeat(1000);
    expect(parseCitationReply(r, page, noPartial, 0.6).citation.title).toHaveLength(300);
  });

  it('flags an invalid date and zeroes its confidence', () => {
    const r: any = goodReply();
    r.publishedDate.value = '2021-02-30';
    const out = parseCitationReply(r, page, noPartial, 0.6);
    expect(out.citation.publishedDate).toBeUndefined();
    expect(out.confidence.publishedDate).toBe(0);
    const item = out.needsReview.find((i) => i.field === 'publishedDate')!;
    expect(item.reason).toContain('not a valid date');
  });

  it('flags a hallucinated author and caps confidence', () => {
    const r: any = goodReply();
    r.authors.items = [{ given: 'Zed', family: 'Nowhere', confidence: 0.95 }];
    const out = parseCitationReply(r, page, noPartial, 0.6);
    expect(out.citation.authors[0].confidence).toBe(0.2);
    expect(out.confidence.authors).toBe(0.2);
    expect(out.needsReview.find((i) => i.field === 'authors')!.reason).toContain('does not appear');
  });

  it('accepts an author found only in the URL', () => {
    const r: any = goodReply();
    r.authors.items = [{ given: 'Zed', family: 'Nowhere', confidence: 0.95 }];
    const out = parseCitationReply(r, { ...page, url: 'https://example.com/by-zed-nowhere' }, noPartial, 0.6);
    expect(out.citation.authors[0].confidence).toBe(0.95);
  });

  it('checks organizations by full name', () => {
    const r: any = goodReply();
    r.authors.items = [{ name: 'Example University', isOrganization: true, given: 'X', family: 'Y', confidence: 0.9 }];
    const out = parseCitationReply(r, page, noPartial, 0.6);
    const a = out.citation.authors[0];
    expect(a.isOrganization).toBe(true);
    expect(a.given).toBeUndefined();
    expect(a.family).toBeUndefined();
    expect(a.confidence).toBe(0.9);
  });

  it('drops authors with no name and limits the list to 25', () => {
    const r: any = goodReply();
    r.authors.items = [null, 'str', {}, ...Array.from({ length: 40 }, () => ({ name: 'Jane Doe', confidence: 1 }))];
    const out = parseCitationReply(r, page, noPartial, 0.6);
    expect(out.citation.authors).toHaveLength(25);
  });

  it('takes the lowest author confidence for the list', () => {
    const r: any = goodReply();
    r.authors.items = [
      { name: 'Jane Doe', confidence: 0.9 },
      { name: 'Jane Doe', confidence: 0.4 },
    ];
    const out = parseCitationReply(r, page, noPartial, 0.3);
    expect(out.confidence.authors).toBe(0.4);
  });

  it('keeps qualifications whose evidence is on the page', () => {
    const r: any = goodReply();
    r.authors.items[0].qualifications = {
      jobTitle: 'Professor',
      credentials: ['PhD', '', null],
      evidence: 'Jane Doe is a professor of biology at Example University',
    };
    const out = parseCitationReply(r, page, noPartial, 0.6);
    const q = out.citation.authors[0].qualifications!;
    expect(q.jobTitle).toBe('Professor');
    expect(q.credentials).toEqual(['PhD']);
    expect(out.needsReview).toEqual([]);
  });

  it('discards qualifications whose evidence is not on the page', () => {
    const r: any = goodReply();
    r.authors.items[0].qualifications = { jobTitle: 'Nobel laureate', evidence: 'She won the Nobel prize' };
    const out = parseCitationReply(r, page, noPartial, 0.6);
    expect(out.citation.authors[0].qualifications).toBeUndefined();
    const item = out.needsReview.find((i) => i.field === 'qualifications:Jane Doe')!;
    expect(item.confidence).toBe(0);
  });

  it('flags qualifications without evidence', () => {
    const r: any = goodReply();
    r.authors.items[0].qualifications = { jobTitle: 'Professor' };
    const out = parseCitationReply(r, page, noPartial, 0.6);
    expect(out.citation.authors[0].qualifications).toBeDefined();
    expect(out.needsReview.some((i) => i.field === 'qualifications:Jane Doe')).toBe(true);
  });

  it('ignores an empty qualifications object', () => {
    const r: any = goodReply();
    r.authors.items[0].qualifications = { jobTitle: 'null', credentials: [] };
    expect(parseCitationReply(r, page, noPartial, 0.6).citation.authors[0].qualifications).toBeUndefined();
  });

  it('flags present fields below the review threshold but not absent ones', () => {
    const r: any = goodReply();
    r.publisher.confidence = 0.3;
    r.volume = { value: null, confidence: 0.1 };
    const out = parseCitationReply(r, page, noPartial, 0.6);
    const fields = out.needsReview.map((i) => i.field);
    expect(fields).toContain('publisher');
    expect(fields).not.toContain('volume');
  });

  it('honours needsReview and uses the model note as the reason', () => {
    const r: any = goodReply();
    r.title.needsReview = true;
    r.title.note = 'looks like a headline';
    const item = parseCitationReply(r, page, noPartial, 0.6).needsReview.find((i) => i.field === 'title')!;
    expect(item.reason).toBe('looks like a headline');
  });

  it('merges multiple reasons for one field and keeps the lowest confidence', () => {
    const r: any = goodReply();
    r.authors.needsReview = true;
    r.authors.items = [{ name: 'Zed Nowhere', confidence: 0.9 }];
    const item = parseCitationReply(r, page, noPartial, 0.6).needsReview.find((i) => i.field === 'authors')!;
    expect(item.reason).toContain(';');
    expect(item.confidence).toBeLessThanOrEqual(0.2);
  });

  it('sorts review items by ascending confidence', () => {
    const r: any = goodReply();
    r.publisher.confidence = 0.5;
    r.title.confidence = 0.1;
    const out = parseCitationReply(r, page, noPartial, 0.6);
    const scores = out.needsReview.map((i) => i.confidence);
    expect(scores).toEqual([...scores].sort((a, b) => a - b));
  });

  describe('agreement with the regex pass', () => {
    it('marks matching values as agree and boosts confidence up to 1', () => {
      const r: any = goodReply();
      r.title.confidence = 0.95;
      const out = parseCitationReply(r, page, { title: 'a  title!', date: '2020-05-17', source: 'the journal', author: 'Doe' } as any, 0.6);
      expect(out.agreement.title).toBe('agree');
      expect(out.agreement.publishedDate).toBe('agree');
      expect(out.agreement.containerTitle).toBe('agree');
      expect(out.agreement.authors).toBe('agree');
      expect(out.confidence.title).toBe(1);
    });

    it('marks different values as replaced', () => {
      const out = parseCitationReply(goodReply(), page, { title: 'Other', author_cite: 'Smith' } as any, 0.6);
      expect(out.agreement.title).toBe('replaced');
      expect(out.agreement.authors).toBe('replaced');
    });

    it('records nothing when either side is missing', () => {
      const r: any = goodReply();
      r.title.value = null;
      const out = parseCitationReply(r, page, { title: 'Other' } as any, 0.6);
      expect(out.agreement.title).toBeUndefined();
      expect(parseCitationReply(goodReply(), page, noPartial, 0.6).agreement).toEqual({});
    });
  });
});
