import type { Metadata } from "next";
import { BlogIndex } from "@/components/blog/BlogIndex";
import { BlogShell } from "@/components/blog/BlogShell";
import { listBlogPosts, listPublishedTags } from "@/lib/blog/posts";
import { config } from "@/lib/config/site";

export const metadata: Metadata = {
  title: `Blog - ${config.appName}`,
  description: `Product updates, research notes, and how we build ${config.appName}.`,
  alternates: { canonical: "/blog" },
  openGraph: {
    title: `Blog - ${config.appName}`,
    description: `Product updates, research notes, and how we build ${config.appName}.`,
    url: `${config.baseUrl}/blog`,
    type: "website",
  },
};

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ tag?: string; q?: string }> };

export default async function BlogIndexPage({ searchParams }: Props) {
  const params = await searchParams;
  const tag = params.tag?.trim().toLowerCase() || null;
  const q = params.q?.trim() || "";

  let posts: Awaited<ReturnType<typeof listBlogPosts>>["posts"] = [];
  let tags: string[] = [];
  let loadError: string | null = null;

  try {
    const [listed, publishedTags] = await Promise.all([
      listBlogPosts({ status: "published", limit: 48, tag: tag ?? undefined, q: q || undefined }),
      listPublishedTags(),
    ]);
    posts = listed.posts;
    tags = publishedTags;
  } catch (err) {
    loadError = err instanceof Error ? err.message : "Could not load posts";
  }

  const crumbs = [
    { label: "Home", href: "/" },
    { label: "Blog", href: tag ? "/blog" : undefined },
    ...(tag ? [{ label: tag }] : []),
  ];

  return (
    <BlogShell crumbs={crumbs} tags={tags} activeTag={tag}>
      {loadError ? (
        <p className="mx-auto max-w-5xl rounded-xl border border-border bg-secondary/40 px-4 py-3 text-sm text-muted-foreground">
          Blog posts are temporarily unavailable. Apply migrations{" "}
          <code className="rounded bg-secondary px-1 text-xs">0017_add_blog_posts</code> /{" "}
          <code className="rounded bg-secondary px-1 text-xs">0018_seed_paper_release</code> if this
          is a fresh database.
        </p>
      ) : posts.length === 0 && !q && !tag ? (
        <div className="mx-auto max-w-5xl rounded-2xl border border-dashed border-border bg-secondary/20 px-6 py-16 text-center">
          <p className="text-base font-medium text-foreground">No posts yet</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Published posts will appear here. Admins can create them at{" "}
            <code className="rounded bg-secondary px-1.5 py-0.5 text-xs">/admin/blog</code>.
          </p>
        </div>
      ) : (
        <BlogIndex posts={posts} initialQuery={q} tag={tag} />
      )}
    </BlogShell>
  );
}
