import { describe, expect, it } from 'vitest';

import { extractMarkdownOutline } from './articleOutline';

describe('extractMarkdownOutline', () => {
  it('returns an empty list for blank markdown', () => {
    expect(extractMarkdownOutline('')).toEqual([]);
    expect(extractMarkdownOutline('   \n')).toEqual([]);
  });

  it('collects ATX headings in document order with depth', () => {
    const items = extractMarkdownOutline(`# Title

Intro.

## Section One

### Detail

## Section Two
`);
    expect(items.map((item) => [item.depth, item.title])).toEqual([
      [1, 'Title'],
      [2, 'Section One'],
      [3, 'Detail'],
      [2, 'Section Two'],
    ]);
  });

  it('skips headings inside fenced code blocks', () => {
    const items = extractMarkdownOutline(`# Real

\`\`\`
# Not a heading
\`\`\`

## Also real
`);
    expect(items.map((item) => item.title)).toEqual(['Real', 'Also real']);
  });
});
