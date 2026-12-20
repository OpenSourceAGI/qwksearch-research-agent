import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as trendingApi from '../src/api/trending';
import {
  DEFAULT_NEWS_PROVIDER_ID,
  NEWS_PROVIDERS,
  flattenNewsItems,
  getNewsProvider,
  resolveNewsProviderId,
} from '../src/providers';
import { TRENDING_NEWS_SOURCES } from '../src/types';

describe('news provider registry', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('lists one provider per source, default first, with unique ids and labels', () => {
    expect(NEWS_PROVIDERS.map((p) => p.id)).toEqual([...TRENDING_NEWS_SOURCES]);
    expect(NEWS_PROVIDERS[0].id).toBe(DEFAULT_NEWS_PROVIDER_ID);
    expect(new Set(NEWS_PROVIDERS.map((p) => p.label)).size).toBe(NEWS_PROVIDERS.length);
    for (const provider of NEWS_PROVIDERS) {
      expect(provider.label).toBeTruthy();
      expect(provider.description).toBeTruthy();
      expect(typeof provider.fetch).toBe('function');
    }
  });

  it('keeps the current provider as the default', () => {
    expect(DEFAULT_NEWS_PROVIDER_ID).toBe('trending');
  });

  it('includes the existing hckrnews provider and the new hckr one', () => {
    expect(getNewsProvider('hckrnews')?.label).toBe('Hacker News');
    expect(getNewsProvider('hckr')?.label).toBe('hckr news');
  });

  it('looks providers up and rejects unknown ids', () => {
    expect(getNewsProvider('hckr')?.id).toBe('hckr');
    expect(getNewsProvider('nope')).toBeUndefined();
    expect(getNewsProvider(undefined)).toBeUndefined();
  });

  it('resolves anything that is not a provider id to the default', () => {
    expect(resolveNewsProviderId('hckr')).toBe('hckr');
    expect(resolveNewsProviderId('hckrnews')).toBe('hckrnews');
    for (const bad of [null, undefined, '', 'HCKR', 'hckr.news', 42, {}]) {
      expect(resolveNewsProviderId(bad)).toBe('trending');
    }
  });

  it.each(NEWS_PROVIDERS.map((p) => [p.id]))('fetches %s through getTrendingNews with its own source', async (id) => {
    const answer = { topics: [] };
    const spy = vi.spyOn(trendingApi, 'getTrendingNews').mockResolvedValue(answer);
    const provider = getNewsProvider(id)!;

    const result = await provider.fetch({ apiEndpoint: '/api/news/trending', limit: 15, topics: ['a'] });

    expect(result).toBe(answer);
    expect(spy).toHaveBeenCalledWith({
      apiEndpoint: '/api/news/trending',
      limit: 15,
      topics: ['a'],
      source: id,
    });
  });

  it('flattens every topic’s items in order', () => {
    const items = flattenNewsItems({
      topics: [
        { topic: 'a', newsCount: 2, articles: [{ title: '1' }, { title: '2' }] },
        { topic: 'b', newsCount: 1, articles: [{ title: '3', points: 5 }] },
      ],
    });
    expect(items.map((i) => i.title)).toEqual(['1', '2', '3']);
    expect(flattenNewsItems(null)).toEqual([]);
  });
});
