import Link from "next/link";
import type { BlogPostRow } from "@/lib/blog/posts";
import { config } from "@/lib/config/site";
import { BlogMarkdown } from "./BlogMarkdown";

/**
 * Marketing article layout (Untitled “Blog post 01” cues): hero meta, body,
 * author bio, related posts, product CTA — no docs sidebar chrome.
 */

function formatDate(value: Date | string | number | null | undefined): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function BlogArticle({
  post,
  related,
}: {
  post: BlogPostRow;
  related: BlogPostRow[];
}) {
  const when = formatDate(post.publishedAt ?? post.createdAt);
  const tags = Array.isArray(post.tags) ? post.tags : [];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
              Q
            </span>
            <span className="text-sm font-semibold tracking-tight">{config.appName}</span>
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            <Link href="/blog" className="text-muted-foreground hover:text-foreground">
              Blog
            </Link>
            <Link href="/features" className="text-muted-foreground hover:text-foreground">
              Product
            </Link>
            <Link
              href="/"
              className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
            >
              Open app
            </Link>
          </nav>
        </div>
      </header>

      <article>
        <div className="mx-auto max-w-3xl px-4 pb-6 pt-10 sm:px-6 sm:pt-14">
          {tags.length > 0 ? (
            <div className="mb-4 flex flex-wrap gap-2">
              {tags.map((tag) => (
                <Link
                  key={tag}
                  href={`/blog/tags/${encodeURIComponent(tag)}`}
                  className="rounded-full border border-border bg-secondary/60 px-2.5 py-0.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  {tag}
                </Link>
              ))}
            </div>
          ) : null}

          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl md:text-5xl">
            {post.title}
          </h1>

          {post.excerpt ? (
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{post.excerpt}</p>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center gap-3 border-b border-border pb-8 text-sm text-muted-foreground">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-foreground">
              {(post.authorName || "Q").slice(0, 1).toUpperCase()}
            </div>
            <div>
              <p className="font-medium text-foreground">{post.authorName}</p>
              <p className="text-xs">
                {post.authorRole ? `${post.authorRole} · ` : ""}
                {when}
              </p>
            </div>
          </div>
        </div>

        {post.coverImageUrl ? (
          <div className="mx-auto mb-10 max-w-5xl px-4 sm:px-6">
            <div className="overflow-hidden rounded-2xl border border-border bg-secondary">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={post.coverImageUrl}
                alt=""
                className="aspect-[21/9] w-full object-cover"
              />
            </div>
          </div>
        ) : null}

        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <BlogMarkdown content={post.content || ""} />
        </div>

        {(post.authorBio || post.authorName) && (
          <div className="mx-auto mt-12 max-w-3xl px-4 sm:px-6">
            <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                About the author
              </p>
              <div className="mt-3 flex gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-secondary text-base font-semibold">
                  {(post.authorName || "Q").slice(0, 1).toUpperCase()}
                </div>
                <div>
                  <p className="font-semibold text-foreground">{post.authorName}</p>
                  {post.authorRole ? (
                    <p className="text-sm text-muted-foreground">{post.authorRole}</p>
                  ) : null}
                  {post.authorBio ? (
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {post.authorBio}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="mx-auto mt-12 max-w-3xl px-4 sm:px-6">
          <div className="overflow-hidden rounded-2xl bg-primary px-6 py-8 text-primary-foreground sm:px-8">
            <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
              Research with citations built in
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-primary-foreground/80">
              Search 100+ engines, extract sources, and draft in REASON — all in one{" "}
              {config.appName} workspace.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/"
                className="rounded-lg bg-primary-foreground px-4 py-2 text-sm font-medium text-primary hover:opacity-90"
              >
                Try {config.appName}
              </Link>
              <Link
                href="/features"
                className="rounded-lg border border-primary-foreground/30 px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-foreground/10"
              >
                See features
              </Link>
            </div>
          </div>
        </div>

        {related.length > 0 ? (
          <section className="mx-auto mt-16 max-w-5xl px-4 pb-20 sm:px-6">
            <div className="mb-6 flex items-end justify-between gap-4">
              <h2 className="text-xl font-semibold tracking-tight">Related posts</h2>
              <Link href="/blog" className="text-sm text-muted-foreground hover:text-foreground">
                View all →
              </Link>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item) => (
                <Link
                  key={item.id}
                  href={`/blog/${item.slug}`}
                  className="group rounded-2xl border border-border bg-card p-5 transition-shadow hover:shadow-md"
                >
                  <p className="text-xs text-muted-foreground">
                    {formatDate(item.publishedAt ?? item.createdAt)}
                  </p>
                  <h3 className="mt-2 font-semibold tracking-tight group-hover:text-primary">
                    {item.title}
                  </h3>
                  {item.excerpt ? (
                    <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{item.excerpt}</p>
                  ) : null}
                </Link>
              ))}
            </div>
          </section>
        ) : (
          <div className="h-16" />
        )}
      </article>
    </div>
  );
}
