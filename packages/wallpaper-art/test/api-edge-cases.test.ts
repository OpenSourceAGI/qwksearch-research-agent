import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  HOMEPAGE_WALLPAPER_SETTINGS,
  WALLPAPERS,
  countWallpapers,
  getWallpaper,
  isStillWallpaper,
  isVideoWallpaper,
  kindLabel,
  listPolars,
  listStills,
  listVideos,
  listWallpapers,
  randomStill,
  randomVideo,
  randomWallpaper,
} from '../src';
import type { Wallpaper } from '../src';

const mk = (over: Partial<Wallpaper> & { id: string }): Wallpaper => ({
  file: `${over.id}.png`,
  url: `https://i.imgur.com/${over.id}.png`,
  kind: 'still',
  format: 'png',
  animated: false,
  title: over.id,
  description: over.id,
  ...over,
});

const fixture: Wallpaper[] = [
  mk({ id: 'aaa' }),
  mk({ id: 'bbb', format: 'jpeg', file: 'bbb.jpeg', url: 'https://i.imgur.com/bbb.jpeg' }),
  mk({ id: 'ccc', format: 'gif', animated: true, file: 'ccc.gif', url: 'https://i.imgur.com/ccc.gif' }),
  mk({ id: 'ddd', kind: 'video', format: 'mp4', animated: true, file: 'ddd.mp4', url: 'https://i.imgur.com/ddd.mp4' }),
  mk({ id: 'eee', variants: { polar: 'https://x/polar.png' } }),
  mk({ id: 'fff', variants: { polaroid: 'https://x/polaroid.png' } }),
  mk({ id: 'ggg', variants: {} }),
];

afterEach(() => vi.restoreAllMocks());

describe('getWallpaper edge cases', () => {
  it('returns undefined for empty / whitespace / unknown input', () => {
    expect(getWallpaper('')).toBeUndefined();
    expect(getWallpaper('   ')).toBeUndefined();
    expect(getWallpaper('doesNotExist')).toBeUndefined();
  });

  it('trims surrounding whitespace', () => {
    const w = WALLPAPERS[0];
    expect(getWallpaper(`  ${w.id}  `)).toEqual(w);
  });

  it('ignores query strings and path prefixes on bare filenames', () => {
    const w = WALLPAPERS[0];
    expect(getWallpaper(`some/dir/${w.file}`)).toEqual(w);
    expect(getWallpaper(w.url)).toEqual(w);
  });

  it('ignores the host of a URL and resolves by path id', () => {
    const w = WALLPAPERS[0];
    expect(getWallpaper(`https://other.example/${w.file}`)).toEqual(w);
  });

  it('does not throw on malformed URLs', () => {
    expect(() => getWallpaper('http://')).not.toThrow();
    expect(getWallpaper('http://')).toBeUndefined();
  });

  it('is case sensitive on ids', () => {
    const w = WALLPAPERS[0];
    const flipped = w.id === w.id.toUpperCase() ? w.id.toLowerCase() : w.id.toUpperCase();
    if (flipped !== w.id) expect(getWallpaper(flipped)).toBeUndefined();
  });
});

describe('isVideoWallpaper / isStillWallpaper', () => {
  it('handles Wallpaper objects directly', () => {
    expect(isVideoWallpaper(fixture[3])).toBe(true);
    expect(isVideoWallpaper(fixture[0])).toBe(false);
    expect(isStillWallpaper(fixture[2])).toBe(true); // gif is still
    expect(isStillWallpaper(fixture[3])).toBe(false);
  });

  it('falls back to extension sniffing for unknown strings', () => {
    expect(isVideoWallpaper('https://example.com/unknown.MP4')).toBe(true);
    expect(isVideoWallpaper('https://example.com/unknown.webm?x=1')).toBe(true);
    expect(isVideoWallpaper('https://example.com/unknown.png')).toBe(false);
    expect(isVideoWallpaper('mp4')).toBe(false);
    expect(isVideoWallpaper('')).toBe(false);
    expect(isStillWallpaper('https://example.com/unknown.webm')).toBe(false);
    expect(isStillWallpaper('https://example.com/unknown.jpg')).toBe(true);
  });

  it('is mutually exclusive for every catalog entry', () => {
    for (const w of WALLPAPERS) {
      expect(isVideoWallpaper(w)).not.toBe(isStillWallpaper(w));
      expect(isVideoWallpaper(w.url)).toBe(w.kind === 'video');
    }
  });
});

describe('listWallpapers', () => {
  it('returns a copy, not the source array', () => {
    const out = listWallpapers(undefined, fixture);
    expect(out).toEqual(fixture);
    expect(out).not.toBe(fixture);
    expect(listWallpapers({}, fixture)).toHaveLength(fixture.length);
  });

  it('accepts array filters for kind and format', () => {
    expect(listWallpapers({ kind: ['still', 'video'] }, fixture)).toHaveLength(fixture.length);
    expect(listWallpapers({ format: ['gif', 'mp4'] }, fixture).map((w) => w.id)).toEqual(['ccc', 'ddd']);
    expect(listWallpapers({ kind: [] }, fixture)).toEqual([]);
  });

  it('filters animated true and false', () => {
    expect(listWallpapers({ animated: true }, fixture).map((w) => w.id)).toEqual(['ccc', 'ddd']);
    expect(listWallpapers({ animated: false }, fixture)).toHaveLength(5);
  });

  it('filters by variant, ignoring empty variant objects', () => {
    expect(listWallpapers({ variant: 'polar' }, fixture).map((w) => w.id)).toEqual(['eee']);
    expect(listWallpapers({ variant: 'polaroid' }, fixture).map((w) => w.id)).toEqual(['fff']);
  });

  it('normalizes ids given as URLs or filenames', () => {
    const out = listWallpapers({ ids: ['https://i.imgur.com/aaa.png', 'bbb.jpeg'] }, fixture);
    expect(out.map((w) => w.id)).toEqual(['aaa', 'bbb']);
  });

  it('empty ids list matches nothing; empty excludeIds matches everything', () => {
    expect(listWallpapers({ ids: [] }, fixture)).toEqual([]);
    expect(listWallpapers({ excludeIds: [] }, fixture)).toHaveLength(fixture.length);
  });

  it('excludeIds wins over ids', () => {
    expect(listWallpapers({ ids: ['aaa', 'bbb'], excludeIds: ['bbb'] }, fixture).map((w) => w.id)).toEqual(['aaa']);
  });

  it('combines filters with AND semantics', () => {
    expect(listWallpapers({ kind: 'still', animated: true }, fixture).map((w) => w.id)).toEqual(['ccc']);
    expect(listWallpapers({ kind: 'video', format: 'gif' }, fixture)).toEqual([]);
  });

  it('works on an empty source', () => {
    expect(listWallpapers({ kind: 'still' }, [])).toEqual([]);
  });
});

describe('listStills / listVideos', () => {
  it('cannot be overridden to a different kind by the caller', () => {
    const sneaky = { kind: 'video' } as never;
    expect(listStills(sneaky).every((w) => w.kind === 'still')).toBe(true);
    expect(listVideos({ kind: 'still' } as never).every((w) => w.kind === 'video')).toBe(true);
  });

  it('forwards other filters', () => {
    expect(listStills({ format: 'gif' })).toHaveLength(1);
    expect(listVideos({ format: 'gif' })).toEqual([]);
  });
});

describe('listPolars', () => {
  it('returns [] for the real catalog', () => {
    expect(listPolars('polar')).toEqual([]);
    expect(listPolars('polaroid')).toEqual([]);
  });

  it('applies an additional filter on top of the variant', () => {
    expect(listPolars('any', { kind: 'video' })).toEqual([]);
    expect(listPolars('any', { kind: 'still' })).toEqual([]);
  });
});

describe('randomWallpaper', () => {
  it('picks the first item when Math.random is 0 and the last near 1', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    expect(randomWallpaper({ ids: ['aaa', 'bbb'] })).toBeNull(); // real catalog has no such ids
    const first = randomWallpaper();
    expect(first).toEqual(WALLPAPERS[0]);
    vi.spyOn(Math, 'random').mockReturnValue(0.999999);
    expect(randomWallpaper()).toEqual(WALLPAPERS[WALLPAPERS.length - 1]);
  });

  it('accepts a URL, a list, null or undefined as exclude', () => {
    const w = WALLPAPERS[0];
    vi.spyOn(Math, 'random').mockReturnValue(0);
    expect(randomWallpaper(undefined, w.url)?.id).not.toBe(w.id);
    expect(randomWallpaper(undefined, [w.id, WALLPAPERS[1].id])?.id).toBe(WALLPAPERS[2].id);
    expect(randomWallpaper(undefined, null)).toEqual(w);
    expect(randomWallpaper(undefined, undefined)).toEqual(w);
    expect(randomWallpaper(undefined, [])).toEqual(w);
  });

  it('returns null when the exclude removes the only candidate', () => {
    const video = listVideos()[0];
    const others = listVideos().slice(1).map((v) => v.id);
    expect(randomWallpaper({ kind: 'video' }, [video.id, ...others])).toBeNull();
  });

  it('randomStill / randomVideo honor excludes and extra filters', () => {
    const videos = listVideos();
    const exclude = videos.slice(1).map((v) => v.id);
    for (let i = 0; i < 10; i++) {
      expect(randomVideo(undefined, exclude)?.id).toBe(videos[0].id);
    }
    expect(randomStill({ format: 'gif' })?.format).toBe('gif');
    expect(randomStill({ format: 'mp4' })).toBeNull();
  });
});

describe('countWallpapers', () => {
  it('counts a custom source including variants', () => {
    expect(countWallpapers(fixture)).toEqual({
      total: 7,
      stills: 6,
      videos: 1,
      gifs: 1,
      withPolar: 1,
      withPolaroid: 1,
    });
  });

  it('handles an empty source', () => {
    expect(countWallpapers([])).toEqual({
      total: 0, stills: 0, videos: 0, gifs: 0, withPolar: 0, withPolaroid: 0,
    });
  });
});

describe('kindLabel', () => {
  it('labels both kinds', () => {
    expect(kindLabel('video')).toBe('Video');
    expect(kindLabel('still')).toBe('Still');
  });
});

describe('catalog invariants', () => {
  it('has unique ids, files and urls', () => {
    expect(new Set(WALLPAPERS.map((w) => w.id)).size).toBe(WALLPAPERS.length);
    expect(new Set(WALLPAPERS.map((w) => w.file)).size).toBe(WALLPAPERS.length);
    expect(new Set(WALLPAPERS.map((w) => w.url)).size).toBe(WALLPAPERS.length);
  });

  it('keeps kind, format, animated and file extension consistent', () => {
    for (const w of WALLPAPERS) {
      const ext = w.file.split('.').pop();
      expect(w.file.startsWith(w.id + '.')).toBe(true);
      expect(w.kind).toBe(['mp4', 'webm'].includes(ext!) ? 'video' : 'still');
      expect(w.animated).toBe(w.kind === 'video' || w.format === 'gif');
      expect(w.url.startsWith('https://')).toBe(true);
    }
  });
});

describe('HOMEPAGE_WALLPAPER_SETTINGS', () => {
  it('has sane numeric bounds', () => {
    const s = HOMEPAGE_WALLPAPER_SETTINGS;
    expect(s.opacity).toBeGreaterThan(0);
    expect(s.opacity).toBeLessThanOrEqual(1);
    expect(s.fadeDurationMs).toBeLessThan(s.rotationIntervalMs);
    expect(s.maxCached).toBeGreaterThan(0);
    expect(s.maxCachedBytes).toBeGreaterThan(0);
    expect(s.cacheName).toMatch(/v\d+$/);
  });
});
