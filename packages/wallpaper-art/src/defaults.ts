/**
 * @fileoverview Homepage wallpaper behaviour constants, mirrored from
 * `ChatHomepage` + `background-cache` in research-agent-ui.
 */
import type { HomepageWallpaperSettings } from './types';

/** Defaults matching how qwksearch.com picks and rotates backgrounds. */
export const HOMEPAGE_WALLPAPER_SETTINGS: HomepageWallpaperSettings = {
  showSettingKey: 'showBackgroundArt',
  opacity: 0.3,
  rotationIntervalMs: 20_000,
  fadeDurationMs: 1_000,
  maxCached: 10,
  maxCachedBytes: 15 * 1024 * 1024,
  cacheListKey: 'backgroundArtCache',
  cacheName: 'qwksearch-background-art-v1',
};
