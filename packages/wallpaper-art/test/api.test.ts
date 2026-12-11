import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  HOMEPAGE_WALLPAPER_SETTINGS,
  IMGUR_CDN,
  WALLPAPERS,
  WALLPAPER_URLS,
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

const make = (over: Partial<Wallpaper> & { id: string }): Wallpaper => ({
  file: `${over.id}.png`,
  url: `https://i.imgur.com/${over.id}.png`,
  kind: 'still',
  format: 'png',
  animated: false,
  title: over.id,
  description: over.id,
  ...over,
});

const custom: Wallpaper[] = [
  make({ id: 'aaa' }),
  make({ id: 'bbb', format: 'gif', animated: true, variants: { polar: 'https://x/p.png' } }),
  make({
    id: 'ccc',
    file: 'ccc.mp4',
    url: 'https://i.imgur.com/ccc.mp4',
    kind: 'video',
    format: 'mp4',
    animated: true,
    variants: { polaroid: 'https://x/q.png' },
  }),
];

afterEach(() => vi.restoreAllMocks());

describe('catalog integrity', () => {
  it('has unique ids, files and urls', () => {
    expect(new Set(WALLPAPERS.map((w) => w.id)).size).toBe(WALLPAPERS.length);
    expect(new Set(WALLPAPERS.map((w) => w.file)).size).toBe(WALLPAPERS.length);
    expect(new Set(WALLPAPER_URLS).size).toBe(WALLPAPER_URLS.length);
  });

  it('keeps kind, format and animated consistent', () => {
    for (const w of WALLPAPERS) {
      expect(w.url.startsWith(IMGUR_CDN)).toBe(true);
      expect(w.kind === 'video').toBe(['mp4', 'webm'].includes(w.format));
      expect(w.animated).toBe(w.kind === 'video' || w.format === 'gif');
      expect(w.file.startsWith(w.id + '.')).toBe(true);
    }
  });
});

describe('getWallpaper', () => {
  const sample = WALLPAPERS[0]!;

  it('tolerates whitespace, query-less paths and wrong extensions', () => {
    expect(getWallpaper(`  ${sample.id}  `)).toEqual(sample);
    expect(getWallpaper(`/some/path/${sample.file}`)).toEqual(sample);
    expect(getWallpaper(`${sample.id}.zzz`)).toEqual(sample);
  });

  it('returns undefined for empty, whitespace and unknown input', () => {
    expect(getWallpaper('')).toBeUndefined();
    expect(getWallpaper('   ')).toBeUndefined();
    expect(getWallpaper('does-not-exist')).toBeUndefined();
    expect(getWallpaper('https://i.imgur.com/nope.png')).toBeUndefined();
  });

  it('does not throw on malformed URLs', () => {
    expect(() => getWallpaper('http://')).not.toThrow();
    expect(getWallpaper('http://')).toBeUndefined();
  });
});

describe('isVideoWallpaper / isStillWallpaper', () => {
  it('accepts wallpaper objects', () => {
    expect(isVideoWallpaper(custom[2]!)).toBe(true);
    expect(isVideoWallpaper(custom[0]!)).toBe(false);
    expect(isStillWallpaper(custom[1]!)).toBe(true);
    expect(isStillWallpaper(custom[2]!)).toBe(false);
  });

  it('falls back to extension sniffing for unknown strings', () => {
    expect(isVideoWallpaper('https://example.com/x.MP4')).toBe(true);
    expect(isVideoWallpaper('https://example.com/x.webm?t=1')).toBe(true);
    expect(isVideoWallpaper('https://example.com/x.mp4x')).toBe(false);
    expect(isVideoWallpaper('https://example.com/x.png')).toBe(false);
    expect(isStillWallpaper('https://example.com/x.webm')).toBe(false);
    expect(isStillWallpaper('https://example.com/x.png')).toBe(true);
    expect(isStillWallpaper('')).toBe(true);
  });

  it('prefers the catalog over the extension for known ids', () => {
    const video = WALLPAPERS.find((w) => w.kind === 'video')!;
    expect(isVideoWallpaper(video.id)).toBe(true);
    expect(isStillWallpaper(video.id)).toBe(false);
  });
});

describe('listWallpapers', () => {
  it('returns a copy, not the source array', () => {
    const all = listWallpapers();
    expect(all).toEqual(WALLPAPERS);
    expect(all).not.toBe(WALLPAPERS);
    const viaEmpty = listWallpapers({});
    expect(viaEmpty).toHaveLength(WALLPAPERS.length);
  });

  it('accepts arrays for kind and format', () => {
    expect(listWallpapers({ kind: ['still', 'video'] }, custom)).toHaveLength(3);
    expect(listWallpapers({ kind: [] }, custom)).toEqual([]);
    expect(listWallpapers({ format: ['gif', 'mp4'] }, custom).map((w) => w.id)).toEqual([
      'bbb',
      'ccc',
    ]);
  });

  it('filters animated true and false explicitly', () => {
    expect(listWallpapers({ animated: false }, custom).map((w) => w.id)).toEqual(['aaa']);
    expect(listWallpapers({ animated: true }, custom).map((w) => w.id)).toEqual(['bbb', 'ccc']);
  });

  it('filters by variant', () => {
    expect(listWallpapers({ variant: 'polar' }, custom).map((w) => w.id)).toEqual(['bbb']);
    expect(listWallpapers({ variant: 'polaroid' }, custom).map((w) => w.id)).toEqual(['ccc']);
  });

  it('normalizes ids and excludeIds given as urls or files', () => {
    expect(listWallpapers({ ids: ['https://i.imgur.com/aaa.png', 'ccc.mp4'] }, custom).map((w) => w.id)).toEqual([
      'aaa',
      'ccc',
    ]);
    expect(listWallpapers({ excludeIds: ['https://i.imgur.com/aaa.png'] }, custom).map((w) => w.id)).toEqual([
      'bbb',
      'ccc',
    ]);
  });

  it('treats an empty ids list as match-nothing and empty excludeIds as no-op', () => {
    expect(listWallpapers({ ids: [] }, custom)).toEqual([]);
    expect(listWallpapers({ excludeIds: [] }, custom)).toHaveLength(3);
  });

  it('combines filters with AND semantics and exclude wins over ids', () => {
    expect(listWallpapers({ kind: 'still', animated: true }, custom).map((w) => w.id)).toEqual(['bbb']);
    expect(listWallpapers({ ids: ['aaa'], excludeIds: ['aaa'] }, custom)).toEqual([]);
  });

  it('handles an empty source', () => {
    expect(listWallpapers({ kind: 'still' }, [])).toEqual([]);
    expect(listWallpapers(undefined, [])).toEqual([]);
  });
});

describe('listStills / listVideos / listPolars', () => {
  it('cannot be overridden by a conflicting kind in the filter', () => {
    const sneaky = { kind: 'video' } as never;
    expect(listStills(sneaky).every((w) => w.kind === 'still')).toBe(true);
    expect(listVideos({ kind: 'still' } as never).every((w) => w.kind === 'video')).toBe(true);
  });

  it('listPolars honours the variant argument and filter', () => {
    // The default catalog has no variants, so exercise via monkey-free path: filter + empty.
    expect(listPolars('polar')).toEqual([]);
    expect(listPolars('polaroid', { kind: 'video' })).toEqual([]);
    expect(listPolars('any', { ids: [] })).toEqual([]);
  });
});

describe('randomWallpaper', () => {
  it('uses Math.random to index the pool (first and last)', () => {
    const all = listWallpapers();
    vi.spyOn(Math, 'random').mockReturnValue(0);
    expect(randomWallpaper()).toEqual(all[0]);
    vi.spyOn(Math, 'random').mockReturnValue(0.999999);
    expect(randomWallpaper()).toEqual(all[all.length - 1]);
  });

  it('accepts exclude as string, url, array, null and undefined', () => {
    const only = WALLPAPERS.slice(0, 2);
    const ids = only.map((w) => w.id);
    expect(randomWallpaper({ ids }, ids[0]!)?.id).toBe(ids[1]);
    expect(randomWallpaper({ ids }, only[0]!.url)?.id).toBe(ids[1]);
    expect(randomWallpaper({ ids }, [ids[1]!])?.id).toBe(ids[0]);
    expect(['' + ids[0], '' + ids[1]]).toContain(randomWallpaper({ ids }, null)?.id);
    expect(['' + ids[0], '' + ids[1]]).toContain(randomWallpaper({ ids }, undefined)?.id);
  });

  it('returns null when everything is excluded or nothing matches', () => {
    const w = WALLPAPERS[0]!;
    expect(randomWallpaper({ ids: [w.id] }, w.id)).toBeNull();
    expect(randomWallpaper({ ids: [w.id] }, [w.id, 'zzz'])).toBeNull();
    expect(randomWallpaper({ kind: [] })).toBeNull();
  });

  it('ignores unknown excluded ids', () => {
    expect(randomWallpaper({ ids: [WALLPAPERS[0]!.id] }, 'unknown')?.id).toBe(WALLPAPERS[0]!.id);
  });

  it('randomStill / randomVideo respect kind and exclude', () => {
    const videos = listVideos();
    for (let i = 0; i < 20; i++) {
      const v = randomVideo(undefined, videos[0]!.id);
      expect(v?.kind).toBe('video');
      expect(v?.id).not.toBe(videos[0]!.id);
    }
    expect(randomStill({ format: 'gif' })?.format).toBe('gif');
    expect(randomStill({ format: 'mp4' })).toBeNull();
    expect(randomVideo({ format: 'gif' })).toBeNull();
  });
});

describe('countWallpapers', () => {
  it('counts a custom source including variants', () => {
    expect(countWallpapers(custom)).toEqual({
      total: 3,
      stills: 2,
      videos: 1,
      gifs: 1,
      withPolar: 1,
      withPolaroid: 1,
    });
  });

  it('returns zeros for an empty source', () => {
    expect(countWallpapers([])).toEqual({
      total: 0,
      stills: 0,
      videos: 0,
      gifs: 0,
      withPolar: 0,
      withPolaroid: 0,
    });
  });

  it('stills + videos always equals total for the catalog', () => {
    const c = countWallpapers();
    expect(c.stills + c.videos).toBe(c.total);
  });
});

describe('kindLabel', () => {
  it('labels each kind', () => {
    expect(kindLabel('video')).toBe('Video');
    expect(kindLabel('still')).toBe('Still');
  });
});

describe('HOMEPAGE_WALLPAPER_SETTINGS', () => {
  it('holds sane rotation, cache and opacity values', () => {
    const s = HOMEPAGE_WALLPAPER_SETTINGS;
    expect(s.opacity).toBeGreaterThan(0);
    expect(s.opacity).toBeLessThanOrEqual(1);
    expect(s.fadeDurationMs).toBeLessThan(s.rotationIntervalMs);
    expect(s.maxCached).toBeGreaterThan(0);
    expect(s.maxCachedBytes).toBe(15 * 1024 * 1024);
    expect(s.cacheName).toMatch(/^qwksearch-/);
    expect(s.showSettingKey).not.toBe(s.cacheListKey);
  });
});
