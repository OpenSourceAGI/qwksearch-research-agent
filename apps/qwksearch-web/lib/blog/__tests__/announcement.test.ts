import { describe, expect, it } from 'vitest';
import {
  categoryLabel,
  estimateReadMinutes,
  formatAnnouncementDate,
  formatAuthorNames,
  formatReadTime,
} from '../announcement';
import { blogSource } from '@/lib/source';
import { tocFromMarkdown } from '../toc';

describe('announcement post chrome', () => {
  it('labels the post from the first tag', () => {
    expect(categoryLabel([{ name: 'Product' }])).toBe('product');
    expect(categoryLabel([])).toBe('blog');
  });

  it('formats the date, authors, and read time', () => {
    expect(formatAnnouncementDate('2026-03-01')).toBe('MAR 1, 2026');
    expect(formatAuthorNames([{ name: 'Alex Rivera' }])).toBe('Alex Rivera');
    expect(
      formatAuthorNames([{ name: 'Alex Rivera' }, { name: 'Morgan Lee' }]),
    ).toBe('Alex Rivera and Morgan Lee');
    expect(formatReadTime(1)).toBe('1 MIN READ');
    expect(formatReadTime(6)).toBe('6 MIN READ');
  });

  it('estimates at least one minute from the post body', () => {
    expect(estimateReadMinutes('')).toBe(1);
    expect(estimateReadMinutes('one two three')).toBe(1);
    const page = blogSource.getPage(['cite-once-write-everywhere']);
    expect(page).toBeTruthy();
    expect(estimateReadMinutes(page!.data.content)).toBeGreaterThanOrEqual(1);
    expect(page!.data.content).not.toMatch(/^---/);
  });

  it('exposes heading contents for a regular post', () => {
    const page = blogSource.getPage(['cite-once-write-everywhere']);
    expect(tocFromMarkdown(page!.data.content)).toEqual([
      {
        title: 'What changes for researchers',
        url: '#what-changes-for-researchers',
        depth: 2,
      },
      { title: 'Try it', url: '#try-it', depth: 2 },
    ]);
  });
});
