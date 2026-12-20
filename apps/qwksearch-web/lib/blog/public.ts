/**
 * Public blog reads: MDX collection first, then published D1 posts whose
 * slug is not already in `content/blog`. Admin-only drafts stay off the list.
 */
import { blogAuthors, blogSource } from '@/lib/source';
import {
  getPosts,
  getBlogUrl,
  tagSlug,
  type BlogAuthor,
  type BlogPost,
} from '@/lib/blog';
import { getDemoPaperPost } from './demo-paper-post';
import { getBlogPostBySlug, listBlogPosts, type BlogPostRow } from './posts';

export function listCollectionPosts(): BlogPost[] {
  return getPosts(blogSource.getPages(), blogAuthors);
}

export function collectionSlugs(): Set<string> {
  return new Set(blogSource.getPages().map((page) => page.slugs[0]).filter(Boolean));
}

function authorFromRow(row: BlogPostRow): BlogAuthor {
  const match = Object.values(blogAuthors).find((author) => author.name === row.authorName);
  if (match) return match;
  return { name: row.authorName || 'QwkSearch', title: row.authorRole ?? undefined };
}

export function rowToBlogPost(row: BlogPostRow): BlogPost {
  const tags = Array.isArray(row.tags) ? row.tags : [];
  return {
    url: getBlogUrl([row.slug]),
    title: row.title,
    description: row.excerpt ?? undefined,
    date: row.publishedAt ? new Date(row.publishedAt) : undefined,
    image: row.coverImageUrl ?? undefined,
    tags: tags.map((name) => {
      const slug = tagSlug(name);
      return { name, slug, url: getBlogUrl(['tags', slug]) };
    }),
    authors: [authorFromRow(row)],
  };
}

export async function listPublicPosts(): Promise<BlogPost[]> {
  const collection = listCollectionPosts();
  const seen = collectionSlugs();

  try {
    const listed = await listBlogPosts({ status: 'published', limit: 100 });
    for (const row of listed.posts) {
      if (seen.has(row.slug)) continue;
      seen.add(row.slug);
      collection.push(rowToBlogPost(row));
    }
  } catch {
    // D1 may be missing locally; the MDX collection still renders.
  }

  const demo = getDemoPaperPost('qwk-citecomp-deep-research');
  if (demo && !seen.has(demo.slug)) {
    collection.push(rowToBlogPost(demo));
  }

  const now = Date.now();
  return collection.sort((a, b) => (b.date?.getTime() ?? now) - (a.date?.getTime() ?? now));
}

export async function getPublicRow(slug: string): Promise<BlogPostRow | null> {
  try {
    const row = await getBlogPostBySlug(slug, { publishedOnly: true });
    if (row) return row;
  } catch {
    // fall through to the in-memory paper seed
  }
  return getDemoPaperPost(slug);
}

export function pageToRow(slug: string): BlogPostRow | null {
  const page = blogSource.getPage([slug]);
  if (!page) return null;
  const authorId = page.data.authors?.[0];
  const author = (authorId && blogAuthors[authorId]) || blogAuthors.qwksearch;
  const stamp = page.data.date ? new Date(page.data.date) : new Date();
  return {
    id: `mdx-${slug}`,
    slug,
    title: page.data.title,
    excerpt: page.data.description ?? null,
    content: page.data.content,
    coverImageUrl: page.data.image ?? null,
    authorName: author.name,
    authorRole: author.title ?? null,
    authorBio: null,
    tags: page.data.tags ?? [],
    status: 'published',
    publishedAt: stamp,
    createdBy: null,
    updatedBy: null,
    createdAt: stamp,
    updatedAt: stamp,
  };
}
