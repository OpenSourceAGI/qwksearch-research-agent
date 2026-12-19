import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { blogAuthors, blogSource } from '@/lib/source';
import { findPost } from '@/lib/blog';
import { getMDXComponents } from '@/components/mdx';
import {
  BlogAuthors,
  BlogBackLink,
  BlogBody,
  BlogDate,
  BlogDescription,
  BlogHeader,
  BlogPage,
  BlogPostNav,
  BlogTags,
  BlogTitle,
} from '@/components/blog';
import { BlogArticle } from '@/components/blog/BlogArticle';
import { PaperArticle } from '@/components/blog/paper/PaperArticle';
import { isPaperPost } from '@/lib/blog/is-paper-post';
import { getPaperExtras } from '@/lib/blog/paper-extras';
import { getPublicRow, listPublicPosts, pageToRow } from '@/lib/blog/public';
import { listBlogPosts } from '@/lib/blog/posts';
import { config } from '@/lib/config/site';

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return blogSource.getPages().map((page) => ({ slug: page.slugs[0] }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = blogSource.getPage([slug]);
  if (page) {
    return {
      title: `${page.data.title} - ${config.appName} Blog`,
      description: page.data.description || page.data.title,
      alternates: { canonical: `/blog/${slug}` },
    };
  }
  const row = await getPublicRow(slug);
  if (!row) return { title: `Post - ${config.appName}` };
  return {
    title: `${row.title} - ${config.appName} Blog`,
    description: row.excerpt || row.title,
    alternates: { canonical: `/blog/${row.slug}` },
  };
}

async function relatedRows(slug: string) {
  try {
    const listed = await listBlogPosts({ status: 'published', limit: 8 });
    return listed.posts.filter((post) => post.slug !== slug).slice(0, 3);
  } catch {
    return [];
  }
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const page = blogSource.getPage([slug]);
  const posts = await listPublicPosts();
  const found = findPost(posts, `/blog/${slug}`);

  const row = (await getPublicRow(slug)) ?? pageToRow(slug);
  if (row && isPaperPost(row)) {
    return (
      <PaperArticle
        post={row}
        related={await relatedRows(slug)}
        extras={getPaperExtras(row.slug)}
      />
    );
  }

  if (page && found) {
    const { post, newer, older } = found;
    const { body: MDX, toc } = await page.data.load();

    return (
      <BlogPage toc={toc}>
        <BlogHeader>
          <BlogBackLink href="/blog" />
          <BlogTitle>{post.title}</BlogTitle>
          <BlogDescription>{post.description}</BlogDescription>
          <BlogAuthors authors={post.authors} />
          <BlogTags tags={post.tags} />
          {post.date && <BlogDate date={post.date} />}
        </BlogHeader>
        <BlogBody>
          <MDX components={getMDXComponents()} />
        </BlogBody>
        <BlogPostNav newer={newer} older={older} />
      </BlogPage>
    );
  }

  if (row) {
    return <BlogArticle post={row} related={await relatedRows(slug)} />;
  }

  notFound();
}
