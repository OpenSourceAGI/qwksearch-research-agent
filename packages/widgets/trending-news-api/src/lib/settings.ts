import { DEFAULT_NEWS_PROVIDER_ID, resolveNewsProviderId } from '../providers';
import type { TrendingNewsSource } from '../types';

/**
 * The key the chosen provider is stored under. It is the same `localStorage`
 * key as the "Trending News Source" field in the app's settings, so the cog
 * menu and the settings page are two views of one value. (The browser
 * extension's side panel is an extension page with its own `localStorage`, and
 * its settings screen writes the same key there.)
 */
export const NEWS_PROVIDER_STORAGE_KEY = 'trendingNewsSource';

/** Fired on `window` after the provider changes, for listeners in the same tab. */
export const CLIENT_CONFIG_CHANGED_EVENT = 'client-config-changed';

type ReadableStorage = Pick<Storage, 'getItem'>;
type WritableStorage = Pick<Storage, 'setItem'>;

function defaultStorage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    // Access to storage can throw (blocked cookies, sandboxed frames).
    return undefined;
  }
}

/** The stored provider, or the default when nothing valid is stored. */
export function readNewsProvider(storage: ReadableStorage | undefined = defaultStorage()): TrendingNewsSource {
  try {
    return resolveNewsProviderId(storage?.getItem(NEWS_PROVIDER_STORAGE_KEY));
  } catch {
    return DEFAULT_NEWS_PROVIDER_ID;
  }
}

/**
 * Stores the provider and tells the rest of the page. A value that names no
 * provider is stored as the default. Returns the id that was stored.
 */
export function writeNewsProvider(
  id: unknown,
  storage: WritableStorage | undefined = defaultStorage()
): TrendingNewsSource {
  const resolved = resolveNewsProviderId(id);
  try {
    storage?.setItem(NEWS_PROVIDER_STORAGE_KEY, resolved);
  } catch {
    // Storage full or blocked: the choice still applies until the next load.
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(CLIENT_CONFIG_CHANGED_EVENT));
  return resolved;
}
