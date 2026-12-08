import { describe, expect, it, vi } from 'vitest';
import {
  articleKey,
  awardReadingXp,
  emptyUserXp,
  getUserReadingXp,
  hasFinishedReading,
  READING_XP_STORAGE_KEY,
  xpForReadingLevel,
} from '../lib/reading-xp';
import { handleReadingXpMessage } from '../background/reading-xp';

function memoryStorage(initial: Record<string, unknown> = {}) {
  const data = { ...initial };
  return {
    data,
    get: vi.fn(async (key: string) => (key in data ? { [key]: data[key] } : {})),
    set: vi.fn(async (items: Record<string, unknown>) => {
      Object.assign(data, items);
    }),
  } as any;
}

describe('xpForReadingLevel', () => {
  it('awards 10 XP per grade level', () => {
    expect(xpForReadingLevel(1)).toBe(10);
    expect(xpForReadingLevel(8)).toBe(80);
    expect(xpForReadingLevel(14)).toBe(140);
    expect(xpForReadingLevel(18)).toBe(180);
  });

  it('caps at grade 18 and floors unscorable text at 10', () => {
    expect(xpForReadingLevel(22)).toBe(180);
    expect(xpForReadingLevel(null)).toBe(10);
    expect(xpForReadingLevel(undefined)).toBe(10);
    expect(xpForReadingLevel(0)).toBe(10);
  });
});

describe('articleKey', () => {
  it('strips hash and trailing slash', () => {
    expect(articleKey('https://example.com/a/#section')).toBe('https://example.com/a');
    expect(articleKey('https://example.com/a/')).toBe('https://example.com/a');
  });
});

describe('hasFinishedReading', () => {
  it('treats short articles that fit on screen as finished', () => {
    expect(hasFinishedReading(0, 800, 700)).toBe(true);
  });

  it('requires ~90% scroll on long articles', () => {
    expect(hasFinishedReading(0, 500, 1500)).toBe(false);
    expect(hasFinishedReading(900, 500, 1500)).toBe(true);
  });
});

describe('awardReadingXp', () => {
  it('persists XP per user and does not double-award the same URL', async () => {
    const storage = memoryStorage();
    const first = await awardReadingXp(
      {
        userId: 'u1',
        url: 'https://example.com/essay',
        title: 'Essay',
        textStandard: 12,
        textStandardLabel: '11th and 12th grade',
      },
      storage
    );
    expect(first.awarded).toBe(true);
    if (first.awarded) {
      expect(first.xp).toBe(120);
      expect(first.totalXp).toBe(120);
      expect(first.articlesRead).toBe(1);
    }

    const again = await awardReadingXp(
      {
        userId: 'u1',
        url: 'https://example.com/essay/#top',
        title: 'Essay',
        textStandard: 12,
      },
      storage
    );
    expect(again.awarded).toBe(false);
    expect(again.totalXp).toBe(120);

    const other = await awardReadingXp(
      {
        userId: 'u2',
        url: 'https://example.com/essay',
        title: 'Essay',
        textStandard: 8,
      },
      storage
    );
    expect(other.awarded).toBe(true);
    if (other.awarded) expect(other.xp).toBe(80);

    const u1 = await getUserReadingXp('u1', storage);
    expect(u1).toEqual(
      expect.objectContaining({ totalXp: 120, articlesRead: 1 })
    );
    expect(storage.data[READING_XP_STORAGE_KEY].u1.awards['https://example.com/essay'].xp).toBe(120);
  });

  it('rejects a missing user id', async () => {
    const result = await awardReadingXp(
      { userId: '', url: 'https://example.com', textStandard: 5 },
      memoryStorage()
    );
    expect(result).toEqual({
      awarded: false,
      reason: 'missing_user',
      totalXp: 0,
      articlesRead: 0,
    });
  });
});

describe('emptyUserXp', () => {
  it('starts at zero', () => {
    expect(emptyUserXp()).toEqual({ totalXp: 0, articlesRead: 0, awards: {} });
  });
});

describe('handleReadingXpMessage', () => {
  it('ignores unrelated messages', () => {
    const send = vi.fn();
    expect(handleReadingXpMessage({ type: 'openTab' }, send)).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });
});
