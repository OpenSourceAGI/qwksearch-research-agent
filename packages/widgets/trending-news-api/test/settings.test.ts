import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CLIENT_CONFIG_CHANGED_EVENT,
  NEWS_PROVIDER_STORAGE_KEY,
  readNewsProvider,
  writeNewsProvider,
} from '../src/lib/settings';

describe('news provider persistence', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('uses the same key as the app’s "Trending News Source" setting', () => {
    expect(NEWS_PROVIDER_STORAGE_KEY).toBe('trendingNewsSource');
  });

  it('defaults to the current provider when nothing is stored', () => {
    expect(readNewsProvider()).toBe('trending');
  });

  it('round-trips a chosen provider through localStorage', () => {
    expect(writeNewsProvider('hckr')).toBe('hckr');
    expect(localStorage.getItem('trendingNewsSource')).toBe('hckr');
    expect(readNewsProvider()).toBe('hckr');

    writeNewsProvider('hckrnews');
    expect(readNewsProvider()).toBe('hckrnews');
  });

  it('reads a value an older settings page wrote', () => {
    localStorage.setItem('trendingNewsSource', 'hckrnews');
    expect(readNewsProvider()).toBe('hckrnews');
  });

  it('falls back to the default for a stored value that names no provider', () => {
    localStorage.setItem('trendingNewsSource', 'bogus');
    expect(readNewsProvider()).toBe('trending');
  });

  it('stores the default when asked to write an unknown provider', () => {
    expect(writeNewsProvider('bogus')).toBe('trending');
    expect(localStorage.getItem('trendingNewsSource')).toBe('trending');
  });

  it('tells the page so the widget re-reads its settings', () => {
    const listener = vi.fn();
    window.addEventListener(CLIENT_CONFIG_CHANGED_EVENT, listener);
    writeNewsProvider('hckr');
    window.removeEventListener(CLIENT_CONFIG_CHANGED_EVENT, listener);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('accepts an injected storage, such as an extension shim', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    };
    writeNewsProvider('hckr', storage);
    expect(store.get('trendingNewsSource')).toBe('hckr');
    expect(readNewsProvider(storage)).toBe('hckr');
    expect(localStorage.getItem('trendingNewsSource')).toBeNull();
  });

  it('survives storage that throws', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('full');
      },
    };
    expect(readNewsProvider(broken)).toBe('trending');
    expect(() => writeNewsProvider('hckr', broken)).not.toThrow();
  });
});
