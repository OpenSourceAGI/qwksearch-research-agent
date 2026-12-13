import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlogArticle } from "@/components/blog/BlogArticle";
import { getBlogPostBySlug, listBlogPosts } from "@/lib/blog/posts";
import { config } from "@/lib/config/site";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  try {
    const post = await getBlogPostBySlug(slug, { publishedOnly: true });
    if (!post) return { title: `Post - ${config.appName}` };
    return {
      title: `${post.title} - ${config.appName} Blog`,
      description: post.excerpt || post.title,
      alternates: { canonical: `/blog/${post.slug}` },
      openGraph: {
        title: post.title,
        description: post.excerpt || post.title,
        url: `${config.baseUrl}/blog/${post.slug}`,
        type: "article",
        ...(post.coverImageUrl ? { images: [{ url: post.coverImageUrl }] } : {}),
      },
    };
  } catch {
    return { title: `Blog - ${config.appName}` };
  }
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  let post;
  try {
    post = await getBlogPostBySlug(slug, { publishedOnly: true });
  } catch {
    notFound();
  }
  if (!post) notFound();

  let related: Awaited<ReturnType<typeof listBlogPosts>>["posts"] = [];
  try {
    const postTags = Array.isArray(post.tags) ? post.tags : [];
    const listed = await listBlogPosts({
      status: "published",
      limit: 6,
      tag: postTags[0],
    });
    related = listed.posts.filter((p) => p.id !== post.id).slice(0, 3);
    if (related.length < 3) {
      const more = await listBlogPosts({ status: "published", limit: 6 });
      const ids = new Set(related.map((p) => p.id).concat(post.id));
      for (const p of more.posts) {
        if (ids.has(p.id)) continue;
        related.push(p);
        if (related.length >= 3) break;
      }
    }
  } catch {
    related = [];
  }

  return <BlogArticle post={post} related={related} />;
}
