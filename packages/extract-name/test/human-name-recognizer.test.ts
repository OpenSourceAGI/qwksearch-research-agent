import { afterEach, describe, expect, it } from 'vitest';
import { extractHumanName } from '../src/human-name-recognizer';
import { setHumanNamesDB } from '../src/human-names-db';

afterEach(() => setHumanNamesDB(null));

describe('extractHumanName', () => {
  it('formats a single person as "Last, First"', () => {
    expect(extractHumanName('John Doe')).toEqual({
      author_cite: 'Doe, John',
      author_short: 'Doe',
      author_type: 1,
    });
  });

  it('strips a "by:" prefix and honorifics', () => {
    expect(extractHumanName('by: Dr. John Smith')).toEqual({
      author_cite: 'Smith, John',
      author_short: 'Smith',
      author_type: 1,
    });
  });

  it('keeps titles, middle initials and honorifics', () => {
    expect(extractHumanName('Dr. John Q. Public Jr.')).toEqual({
      author_cite: 'Public, John Q., Jr.',
      author_short: 'Public',
      author_type: 1,
    });
  });

  it('joins two authors with an ampersand', () => {
    expect(extractHumanName('John Doe and Jane Smith')).toEqual({
      author_cite: 'Doe, John & Smith, Jane',
      author_short: 'Doe & Smith',
      author_type: 2,
    });
  });

  it('collapses three authors to et al. by default', () => {
    expect(extractHumanName('John Doe, Jane Smith, and Alex Jones')).toEqual({
      author_cite: 'Doe, John et al.',
      author_short: 'Doe et al.',
      author_type: 3,
    });
  });

  it('lists three authors in full when maxAuthorsBeforeEtAl allows', () => {
    expect(
      extractHumanName('John Doe, Jane Smith, and Alex Jones', {
        maxAuthorsBeforeEtAl: 3,
      }),
    ).toEqual({
      author_cite: 'Doe, John, Smith, Jane & Jones, Alex',
      author_short: 'Doe et al.',
      author_type: 3,
    });
  });

  it('abbreviates given names when asked', () => {
    expect(
      extractHumanName('John Quincy Doe', {
        formatCiteShortenAuthor: true,
      }),
    ).toEqual({
      author_cite: 'Doe, J. Q.',
      author_short: 'Doe',
      author_type: 1,
    });
  });

  it('leaves organization names unreversed', () => {
    expect(extractHumanName('The New York Times')).toEqual({
      author_cite: 'The New York Times',
      author_short: 'The New York Times',
      author_type: 4,
    });
  });

  it('returns empty output for empty input', () => {
    expect(extractHumanName('')).toEqual({
      author_cite: '',
      author_short: '',
      author_type: 4,
    });
  });

  it('returns empty output for non-string input', () => {
    expect(extractHumanName(null as unknown as string)).toEqual({
      author_cite: '',
      author_short: '',
      author_type: 4,
    });
  });

  it('normalizes erratic internal spacing', () => {
    expect(extractHumanName('John   Doe')).toEqual({
      author_cite: 'Doe, John',
      author_short: 'Doe',
      author_type: 1,
    });
  });

  it('reads a three-word name as an organization without the database', () => {
    // "zephyr", "quill" and "xylo" are absent from the compact list.
    expect(extractHumanName('Zephyr Quill Xylo').author_type).toBe(4);
  });

  it('reads the same name as a person once the database is loaded', () => {
    setHumanNamesDB({ zephyr: 1, quill: 2, xylo: 2 });
    expect(extractHumanName('Zephyr Quill Xylo')).toEqual({
      author_cite: 'Xylo, Zephyr Quill',
      author_short: 'Xylo',
      author_type: 1,
    });
  });
  describe('edge cases', () => {
    it('returns empty output for whitespace-only and non-string inputs', () => {
      const empty = { author_cite: '', author_short: '', author_type: 4 };
      expect(extractHumanName('   ')).toEqual(empty);
      expect(extractHumanName(123 as unknown as string)).toEqual(empty);
      expect(extractHumanName(undefined as unknown as string)).toEqual(empty);
      expect(extractHumanName({} as unknown as string)).toEqual(empty);
    });

    it('strips the "by" prefix case-insensitively with or without a colon', () => {
      for (const input of ['by John Doe', 'BY: John Doe', 'By:John Doe']) {
        expect(extractHumanName(input).author_cite).toBe('Doe, John');
      }
    });

    it('handles a mononym and a two-letter name without throwing', () => {
      expect(extractHumanName('Madonna').author_cite).toBe('Madonna');
      expect(extractHumanName('A B')).toMatchObject({ author_cite: 'B, A', author_type: 1 });
    });

    it('keeps multiple middle names', () => {
      expect(extractHumanName('John Quincy Adams Doe').author_cite).toBe('Doe, John Quincy Adams');
    });

    it('abbreviates every author given name, not only the first', () => {
      expect(
        extractHumanName('John Quincy Doe and Jane Smith', { formatCiteShortenAuthor: true }),
      ).toEqual({
        author_cite: 'Doe, J. Q. & Smith, J.',
        author_short: 'Doe & Smith',
        author_type: 2,
      });
    });

    it('lists four authors in full only when the et-al threshold is raised', () => {
      const input = 'John Doe, Jane Smith, Alex Jones, Bob Lee';
      expect(extractHumanName(input).author_cite).toBe('Doe, John et al.');
      expect(extractHumanName(input, { maxAuthorsBeforeEtAl: 3 }).author_cite).toBe('Doe, John et al.');
      expect(extractHumanName(input, { maxAuthorsBeforeEtAl: 4 })).toEqual({
        author_cite: 'Doe, John, Smith, Jane, Jones, Alex & Lee, Bob',
        author_short: 'Doe et al.',
        author_type: 3,
      });
    });

    it('does not mutate or depend on shared options between calls', () => {
      const opts = { formatCiteShortenAuthor: true };
      const first = extractHumanName('John Doe', opts);
      const second = extractHumanName('John Doe', opts);
      expect(first).toEqual(second);
      expect(opts).toEqual({ formatCiteShortenAuthor: true });
    });

    it('treats a mixed person-and-organization pair as two authors', () => {
      expect(extractHumanName('John Doe and Acme Corp').author_type).toBe(2);
    });

    it('always returns the three result keys with a valid author_type', () => {
      for (const input of ['', 'John Doe', 'Reuters', 'A, B, C, D', 'Dr. X']) {
        const r = extractHumanName(input);
        expect(Object.keys(r).sort()).toEqual(['author_cite', 'author_short', 'author_type']);
        expect([1, 2, 3, 4]).toContain(r.author_type);
      }
    });

    // Known gaps, tracked rather than pinned: a trailing credential or a
    // "Last, First" inversion is currently split into two authors.
    it.todo('keeps "John Doe, PhD" as one author');
    it.todo('parses "Doe, John" as one inverted author');
  });
});

describe('extractHumanName edge cases', () => {
  it.each([[''], ['   '], ['by']])('returns the empty organisation result for %j', (input) => {
    expect(extractHumanName(input)).toEqual({ author_cite: '', author_short: '', author_type: 4 });
  });

  it('returns the empty result for non-string input', () => {
    expect(extractHumanName(null as unknown as string)).toEqual({ author_cite: '', author_short: '', author_type: 4 });
    expect(extractHumanName(42 as unknown as string).author_type).toBe(4);
  });

  it('keeps all three authors when the list has no Oxford comma', () => {
    const r = extractHumanName('John Doe, Jane Roe and Bob Lee', { maxAuthorsBeforeEtAl: 3 });
    expect(r).toEqual({ author_cite: 'Doe, John, Roe, Jane & Lee, Bob', author_short: 'Doe et al.', author_type: 3 });
  });

  it('joins two authors with an ampersand', () => {
    expect(extractHumanName('John Doe & Jane Roe')).toEqual({
      author_cite: 'Doe, John & Roe, Jane',
      author_short: 'Doe & Roe',
      author_type: 2,
    });
  });

  it('collapses to "et al." beyond maxAuthorsBeforeEtAl', () => {
    const r = extractHumanName('John Doe, Jane Roe, Bob Lee, Al Wu', { maxAuthorsBeforeEtAl: 3 });
    expect(r).toEqual({ author_cite: 'Doe, John et al.', author_short: 'Doe et al.', author_type: 3 });
  });

  it('abbreviates forenames when formatCiteShortenAuthor is set', () => {
    expect(extractHumanName('John Quincy Adams', { formatCiteShortenAuthor: true }).author_cite).toBe('Adams, J. Q.');
  });

  it('treats organisations as a single type-4 author', () => {
    expect(extractHumanName('World Health Organization')).toEqual({
      author_cite: 'World Health Organization',
      author_short: 'World Health Organization',
      author_type: 4,
    });
  });

  it('truncates very long organisation names at a word boundary (<= 60 chars)', () => {
    const r = extractHumanName('International Research Foundation for Advanced Computational Linguistics Studies Worldwide');
    expect(r.author_cite.length).toBeLessThanOrEqual(60);
    expect(r.author_cite.endsWith(' ')).toBe(false);
  });

  it('handles a mononym', () => {
    expect(extractHumanName('Madonna')).toMatchObject({ author_cite: 'Madonna', author_type: 1 });
  });

  it('is case-insensitive on the "by:" prefix and collapses repeated spaces', () => {
    expect(extractHumanName('BY:   Dr.  John   Smith')).toEqual({
      author_cite: 'Smith, John',
      author_short: 'Smith',
      author_type: 1,
    });
  });
});
