import { describe, expect, it } from 'vitest';
import { findPost, getPosts, getTagPosts, getTags } from '../index';
import { blogAuthors, blogSource } from '@/lib/source';
import { listCollectionPosts } from '../public';

describe('Fumadocs blog collection', () => {
  it('loads migrated QwkSearch posts including the CiteComp paper', () => {
    const slugs = blogSource.getPages().map((page) => page.slugs[0]);
    expect(slugs).toEqual(
      expect.arrayContaining([
        'cite-once-write-everywhere',
        'multi-engine-search-without-the-noise',
        'skills-memory-for-research-agents',
        'qwk-citecomp-deep-research',
      ]),
    );
    expect(blogSource.getPage(['qwk-citecomp-deep-research'])?.url).toBe(
      '/blog/qwk-citecomp-deep-research',
    );
  });

  it('sorts posts newest first and exposes newer/older neighbors', () => {
    const posts = listCollectionPosts();
    expect(posts[0]?.url).toBe('/blog/qwk-citecomp-deep-research');
    const found = findPost(posts, '/blog/skills-memory-for-research-agents');
    expect(found?.newer?.url).toBe('/blog/qwk-citecomp-deep-research');
    expect(found?.older?.url).toBe('/blog/multi-engine-search-without-the-noise');
  });

  it('builds tag pages from frontmatter', () => {
    const posts = getPosts(blogSource.getPages(), blogAuthors);
    const tags = getTags(posts);
    expect(tags.map((tag) => tag.slug)).toEqual(expect.arrayContaining(['paper', 'product']));
    const paper = getTagPosts(posts, 'paper');
    expect(paper?.posts.some((post) => post.url === '/blog/qwk-citecomp-deep-research')).toBe(
      true,
    );
  });

  it('uses QwkSearch authors rather than the Fumadocs sample author', () => {
    expect(blogAuthors.alex?.name).toBe('Alex Rivera');
    expect(Object.values(blogAuthors).some((author) => author.name === 'Fuma Nama')).toBe(
      false,
    );
  });

  it('compiles each post body in the bundler', async () => {
    for (const page of blogSource.getPages()) {
      expect(typeof page.data.body).toBe('function');
      const loaded = await page.data.load();
      expect(loaded.body).toBe(page.data.body);
    }
  });
});
