import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlogArticle } from "@/components/blog/BlogArticle";
import { PaperArticle } from "@/components/blog/paper/PaperArticle";
import { getDemoPaperPost } from "@/lib/blog/demo-paper-post";
import { isPaperPost } from "@/lib/blog/is-paper-post";
import { getPaperExtras } from "@/lib/blog/paper-extras";
import { getBlogPostBySlug, listBlogPosts } from "@/lib/blog/posts";
import { config } from "@/lib/config/site";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  let post = null;
  try {
    post = await getBlogPostBySlug(slug, { publishedOnly: true });
  } catch {
    post = null;
  }
  post = post ?? getDemoPaperPost(slug);
  if (!post) return { title: `Post - ${config.appName}` };
  const paper = isPaperPost(post);
  return {
    title: `${post.title} - ${config.appName} ${paper ? "Papers" : "Blog"}`,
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
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  let post;
  try {
    post = await getBlogPostBySlug(slug, { publishedOnly: true });
  } catch {
    post = null;
  }
  if (!post) post = getDemoPaperPost(slug);
  if (!post) notFound();

  const paper = isPaperPost(post);

  let related: Awaited<ReturnType<typeof listBlogPosts>>["posts"] = [];
  try {
    const postTags = Array.isArray(post.tags) ? post.tags : [];
    const preferredTag =
      (paper && postTags.find((t) => t === "paper" || t === "research")) ||
      postTags[0];
    const listed = await listBlogPosts({
      status: "published",
      limit: 8,
      tag: preferredTag,
    });
    related = listed.posts.filter((p) => p.id !== post.id).slice(0, 3);
    if (related.length < 3) {
      const more = await listBlogPosts({ status: "published", limit: 8 });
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

  if (paper) {
    return (
      <PaperArticle
        post={post}
        related={related}
        extras={getPaperExtras(post.slug)}
      />
    );
  }

  return <BlogArticle post={post} related={related} />;
}
