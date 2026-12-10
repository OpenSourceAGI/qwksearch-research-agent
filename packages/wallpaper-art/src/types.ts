/**
 * @fileoverview Public types for the QwkSearch homepage wallpaper catalog.
 */

/** Still image (png/jpeg/gif) vs looping video (mp4/webm). */
export type WallpaperKind = 'still' | 'video';

/** File extension / container on Imgur. */
export type WallpaperFormat = 'mp4' | 'webm' | 'gif' | 'png' | 'jpeg';

/**
 * Presentation variants some assets may ship. The homepage catalog currently
 * has no polar / polaroid URLs; the fields exist so consumers can filter when
 * related framed assets are added later.
 */
export type WallpaperVariantName = 'polar' | 'polaroid';

export interface WallpaperVariants {
  polar?: string;
  polaroid?: string;
}

/** One wallpaper from the QwkSearch homepage Imgur set. */
export interface Wallpaper {
  /** Imgur image id (the path segment before the extension). */
  id: string;
  /** Filename on i.imgur.com, e.g. `hyZbH3n.mp4`. */
  file: string;
  /** Full `https://i.imgur.com/…` URL. */
  url: string;
  kind: WallpaperKind;
  format: WallpaperFormat;
  /** True for video and GIF. */
  animated: boolean;
  title: string;
  description: string;
  /** Related framed / alternate URLs when present. */
  variants?: WallpaperVariants;
}

/** Filters for {@link listWallpapers} / {@link randomWallpaper}. */
export interface WallpaperFilter {
  kind?: WallpaperKind | readonly WallpaperKind[];
  format?: WallpaperFormat | readonly WallpaperFormat[];
  animated?: boolean;
  /** Only assets that declare this variant URL. */
  variant?: WallpaperVariantName;
  /** Restrict to these Imgur ids. */
  ids?: readonly string[];
  /** Drop these Imgur ids (or full URLs). */
  excludeIds?: readonly string[];
}

/**
 * Settings the qwksearch.com homepage uses when picking and rotating
 * backgrounds. The demo mirrors these so consumers can tune the same knobs.
 */
export interface HomepageWallpaperSettings {
  /** `localStorage` key; `'false'` hides the background. */
  showSettingKey: string;
  /** Default on-screen opacity (homepage CSS uses `opacity-30`). */
  opacity: number;
  /** Milliseconds between rotations. */
  rotationIntervalMs: number;
  /** Crossfade duration in ms. */
  fadeDurationMs: number;
  /** How many pieces the homepage keeps in Cache Storage. */
  maxCached: number;
  /** Pieces larger than this are shown but not stored. */
  maxCachedBytes: number;
  /** `localStorage` key for the cached URL list. */
  cacheListKey: string;
  /** Cache Storage bucket name. */
  cacheName: string;
}
