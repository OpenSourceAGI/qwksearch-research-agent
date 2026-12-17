/**
 * @fileoverview List / filter / randomize helpers over the wallpaper catalog.
 */
import { WALLPAPERS } from './catalog';
import type { Wallpaper, WallpaperFilter, WallpaperKind } from './types';

function asList<T>(value: T | readonly T[] | undefined): T[] | undefined {
  if (value == null) return undefined;
  return Array.isArray(value) ? [...value] : [value as T];
}

function normalizeId(idOrUrl: string): string {
  const trimmed = idOrUrl.trim();
  if (!trimmed) return trimmed;
  try {
    if (trimmed.includes('://')) {
      const path = new URL(trimmed).pathname.replace(/^\//, '');
      return path.replace(/\.[^.]+$/, '');
    }
  } catch {
    // fall through — treat as a bare id / filename
  }
  return trimmed.replace(/^.*\//, '').replace(/\.[^.]+$/, '');
}

/** Whether a wallpaper (or URL/id) is a video piece. */
export function isVideoWallpaper(wallpaper: Wallpaper | string): boolean {
  if (typeof wallpaper === 'string') {
    const found = getWallpaper(wallpaper);
    if (found) return found.kind === 'video';
    return /\.(mp4|webm)(?:$|\?)/i.test(wallpaper);
  }
  return wallpaper.kind === 'video';
}

/** Whether a wallpaper (or URL/id) is a still (including GIF). */
export function isStillWallpaper(wallpaper: Wallpaper | string): boolean {
  if (typeof wallpaper === 'string') {
    const found = getWallpaper(wallpaper);
    if (found) return found.kind === 'still';
    return !isVideoWallpaper(wallpaper);
  }
  return wallpaper.kind === 'still';
}

/** Look up one wallpaper by Imgur id, filename, or full URL. */
export function getWallpaper(idOrUrl: string): Wallpaper | undefined {
  const id = normalizeId(idOrUrl);
  const raw = idOrUrl.trim();
  return WALLPAPERS.find((w) => w.id === id || w.file === raw || w.url === raw);
}

/** Apply a {@link WallpaperFilter} to the catalog (or a provided list). */
export function listWallpapers(
  filter?: WallpaperFilter,
  source: readonly Wallpaper[] = WALLPAPERS,
): Wallpaper[] {
  if (!filter) return [...source];

  const kinds = asList(filter.kind);
  const formats = asList(filter.format);
  const ids = filter.ids?.map(normalizeId);
  const exclude = new Set((filter.excludeIds ?? []).map(normalizeId));

  return source.filter((w) => {
    if (kinds && !kinds.includes(w.kind)) return false;
    if (formats && !formats.includes(w.format)) return false;
    if (filter.animated != null && w.animated !== filter.animated) return false;
    if (filter.variant && !w.variants?.[filter.variant]) return false;
    if (ids && !ids.includes(w.id)) return false;
    if (exclude.has(w.id)) return false;
    return true;
  });
}

/** Convenience: stills only (png / jpeg / gif). */
export function listStills(filter?: Omit<WallpaperFilter, 'kind'>): Wallpaper[] {
  return listWallpapers({ ...filter, kind: 'still' });
}

/** Convenience: videos only (mp4 / webm). */
export function listVideos(filter?: Omit<WallpaperFilter, 'kind'>): Wallpaper[] {
  return listWallpapers({ ...filter, kind: 'video' });
}

/**
 * Wallpapers that declare a polar or polaroid variant URL.
 * Empty for the current homepage set — kept for API stability.
 */
export function listPolars(
  variant: 'polar' | 'polaroid' | 'any' = 'any',
  filter?: WallpaperFilter,
): Wallpaper[] {
  const base = listWallpapers(filter);
  return base.filter((w) => {
    if (!w.variants) return false;
    if (variant === 'any') return Boolean(w.variants.polar || w.variants.polaroid);
    return Boolean(w.variants[variant]);
  });
}

/**
 * Pick a random wallpaper. Pass `exclude` (id, URL, or list) to avoid
 * repeating the piece currently on screen — matching homepage rotation.
 */
export function randomWallpaper(
  filter?: WallpaperFilter,
  exclude?: string | readonly string[] | null,
): Wallpaper | null {
  const excluded = new Set(
    (exclude == null ? [] : Array.isArray(exclude) ? exclude : [exclude]).map(normalizeId),
  );
  const pool = listWallpapers(filter).filter((w) => !excluded.has(w.id));
  if (!pool.length) return null;
  return pool[Math.floor(Math.random() * pool.length)] ?? null;
}

/** Random still, or `null` if none match. */
export function randomStill(
  filter?: Omit<WallpaperFilter, 'kind'>,
  exclude?: string | readonly string[] | null,
): Wallpaper | null {
  return randomWallpaper({ ...filter, kind: 'still' }, exclude);
}

/** Random video, or `null` if none match. */
export function randomVideo(
  filter?: Omit<WallpaperFilter, 'kind'>,
  exclude?: string | readonly string[] | null,
): Wallpaper | null {
  return randomWallpaper({ ...filter, kind: 'video' }, exclude);
}

/** Count wallpapers by kind and polar/polaroid presence. */
export function countWallpapers(source: readonly Wallpaper[] = WALLPAPERS): {
  total: number;
  stills: number;
  videos: number;
  gifs: number;
  withPolar: number;
  withPolaroid: number;
} {
  let stills = 0;
  let videos = 0;
  let gifs = 0;
  let withPolar = 0;
  let withPolaroid = 0;
  for (const w of source) {
    if (w.kind === 'still') stills += 1;
    else videos += 1;
    if (w.format === 'gif') gifs += 1;
    if (w.variants?.polar) withPolar += 1;
    if (w.variants?.polaroid) withPolaroid += 1;
  }
  return {
    total: source.length,
    stills,
    videos,
    gifs,
    withPolar,
    withPolaroid,
  };
}

/** Resolve a kind label for UI filters. */
export function kindLabel(kind: WallpaperKind): string {
  return kind === 'video' ? 'Video' : 'Still';
}
