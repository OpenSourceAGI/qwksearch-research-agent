import { describe, expect, it } from 'vitest';
import {
  WALLPAPERS,
  WALLPAPER_URLS,
  countWallpapers,
  getWallpaper,
  isStillWallpaper,
  isVideoWallpaper,
  listPolars,
  listStills,
  listVideos,
  listWallpapers,
  randomStill,
  randomVideo,
  randomWallpaper,
} from '../src';

describe('wallpaper catalog', () => {
  it('exports every homepage Imgur asset with metadata', () => {
    expect(WALLPAPERS).toHaveLength(53);
    expect(WALLPAPER_URLS).toHaveLength(53);
    for (const w of WALLPAPERS) {
      expect(w.id).toMatch(/^[A-Za-z0-9]+$/);
      expect(w.url).toBe(`https://i.imgur.com/${w.file}`);
      expect(w.title.length).toBeGreaterThan(0);
      expect(w.description.length).toBeGreaterThan(0);
      expect(['still', 'video']).toContain(w.kind);
    }
  });

  it('classifies videos vs stills from the file extension', () => {
    expect(listVideos()).toHaveLength(3);
    expect(listStills()).toHaveLength(50);
    expect(countWallpapers()).toEqual({
      total: 53,
      stills: 50,
      videos: 3,
      gifs: 1,
      withPolar: 0,
      withPolaroid: 0,
    });
    expect(isVideoWallpaper('https://i.imgur.com/hyZbH3n.mp4')).toBe(true);
    expect(isStillWallpaper('GpWeP6E.gif')).toBe(true);
  });

  it('looks up by id, file, or url', () => {
    const byId = getWallpaper('hyZbH3n');
    const byUrl = getWallpaper('https://i.imgur.com/hyZbH3n.mp4');
    const byFile = getWallpaper('hyZbH3n.mp4');
    expect(byId?.title).toMatch(/mind map/i);
    expect(byUrl).toEqual(byId);
    expect(byFile).toEqual(byId);
  });

  it('filters by kind, format, animated, and polar variants', () => {
    expect(listWallpapers({ kind: 'video' }).every((w) => w.kind === 'video')).toBe(true);
    expect(listWallpapers({ format: 'gif' })).toHaveLength(1);
    expect(listWallpapers({ animated: true }).length).toBeGreaterThan(3);
    expect(listWallpapers({ variant: 'polar' })).toEqual([]);
    expect(listPolars()).toEqual([]);
  });

  it('randomizes without repeating an excluded id', () => {
    const first = randomWallpaper();
    expect(first).not.toBeNull();
    for (let i = 0; i < 30; i++) {
      const next = randomWallpaper(undefined, first!.id);
      expect(next?.id).not.toBe(first!.id);
    }
    expect(randomStill()?.kind).toBe('still');
    expect(randomVideo()?.kind).toBe('video');
    expect(randomWallpaper({ kind: 'video', ids: ['nope'] })).toBeNull();
  });
});
