import Link from "next/link";
import type { BlogPostRow } from "@/lib/blog/posts";

function formatDate(value: Date | string | number | null | undefined): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function BlogPostCard({
  post,
  layout = "grid",
}: {
  post: BlogPostRow;
  layout?: "grid" | "list";
}) {
  const when = formatDate(post.publishedAt ?? post.createdAt);
  const tags = Array.isArray(post.tags) ? post.tags : [];

  if (layout === "list") {
    return (
      <article className="group rounded-2xl border border-border bg-card transition-shadow hover:shadow-md">
        <Link
          href={`/blog/${post.slug}`}
          className="flex flex-col gap-4 p-4 sm:flex-row sm:items-stretch outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5"
        >
          <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-xl bg-secondary sm:aspect-auto sm:h-auto sm:w-48">
            {post.coverImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={post.coverImageUrl}
                alt=""
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />
            ) : (
              <div className="flex h-full min-h-28 w-full items-center justify-center bg-gradient-to-br from-secondary via-background to-muted">
                <span className="text-2xl font-semibold text-muted-foreground/40">Q</span>
              </div>
            )}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {when ? <time dateTime={String(post.publishedAt ?? post.createdAt)}>{when}</time> : null}
              {post.authorName ? (
                <>
                  <span aria-hidden>·</span>
                  <span>{post.authorName}</span>
                </>
              ) : null}
            </div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground group-hover:text-primary">
              {post.title}
            </h2>
            {post.excerpt ? (
              <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                {post.excerpt}
              </p>
            ) : null}
            {tags.length > 0 ? (
              <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </Link>
      </article>
    );
  }

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-shadow hover:shadow-md">
      <Link
        href={`/blog/${post.slug}`}
        className="flex flex-1 flex-col outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="relative aspect-[16/9] overflow-hidden bg-secondary">
          {post.coverImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={post.coverImageUrl}
              alt=""
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-secondary via-background to-muted">
              <span className="text-3xl font-semibold tracking-tight text-muted-foreground/40">
                Q
              </span>
            </div>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-2 p-5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {when ? <time dateTime={String(post.publishedAt ?? post.createdAt)}>{when}</time> : null}
            {when && post.authorName ? <span aria-hidden>·</span> : null}
            {post.authorName ? <span>{post.authorName}</span> : null}
          </div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground transition-colors group-hover:text-primary">
            {post.title}
          </h2>
          {post.excerpt ? (
            <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
              {post.excerpt}
            </p>
          ) : null}
          {tags.length > 0 ? (
            <div className="mt-1 flex flex-wrap gap-1.5">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
                >
                  {tag}
                </span>
              ))}
            </div>
          ) : null}
          <span className="mt-auto pt-3 text-sm font-medium text-foreground/80 group-hover:text-primary">
            Read post →
          </span>
        </div>
      </Link>
    </article>
  );
}
