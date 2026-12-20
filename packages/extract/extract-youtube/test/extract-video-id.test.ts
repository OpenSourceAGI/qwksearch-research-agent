/**
 * @fileoverview Unit tests for YouTube video ID extraction.
 */

import { extractVideoId } from '../src/utils/extract-video-id';

describe('extractVideoId', () => {
  it('returns a bare 11-character id', () => {
    expect(extractVideoId('dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
  });

  it('parses watch, short, embed, live, and youtu.be URLs', () => {
    expect(extractVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(
      'dQw4w9WgXcQ',
    );
    expect(extractVideoId('https://youtu.be/dQw4w9WgXcQ?t=30')).toBe(
      'dQw4w9WgXcQ',
    );
    expect(extractVideoId('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe(
      'dQw4w9WgXcQ',
    );
    expect(extractVideoId('https://www.youtube.com/embed/dQw4w9WgXcQ')).toBe(
      'dQw4w9WgXcQ',
    );
    expect(extractVideoId('https://www.youtube.com/live/dQw4w9WgXcQ')).toBe(
      'dQw4w9WgXcQ',
    );
    expect(
      extractVideoId('https://m.youtube-nocookie.com/watch?v=dQw4w9WgXcQ'),
    ).toBe('dQw4w9WgXcQ');
  });

  it('recovers ids from non-absolute strings', () => {
    expect(extractVideoId('watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractVideoId('youtube.com/shorts/dQw4w9WgXcQ')).toBe(
      'dQw4w9WgXcQ',
    );
  });

  it('returns null for empty or invalid input', () => {
    expect(extractVideoId('')).toBeNull();
    expect(extractVideoId('   ')).toBeNull();
    expect(extractVideoId('https://example.com/watch?v=too-short')).toBeNull();
    expect(extractVideoId('not-a-video-id')).toBeNull();
  });
});
