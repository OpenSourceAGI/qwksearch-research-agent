import Link from "next/link";
import type { BlogPostRow } from "@/lib/blog/posts";

function formatMonoDate(value: Date | string | number | null | undefined): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function PaperHero({
  post,
  notice,
}: {
  post: BlogPostRow;
  notice?: string;
}) {
  const when = formatMonoDate(post.publishedAt ?? post.createdAt);
  const tags = Array.isArray(post.tags) ? post.tags : [];
  const displayTags = tags.filter((t) => t !== "paper" && t !== "paper-release");

  return (
    <header className="pb-8 pt-10 sm:pb-10 sm:pt-14">
      {notice ? (
        <p className="mb-6 rounded-lg border border-[var(--paper-stroke)] bg-[var(--paper-muted)] px-4 py-3 text-sm leading-relaxed text-muted-foreground">
          <span className="hidden font-mono text-xs text-[var(--paper-tertiary)] machine:inline">
            {"> "}
          </span>
          {notice}
        </p>
      ) : null}

      {when ? (
        <time
          dateTime={String(post.publishedAt ?? post.createdAt)}
          className="block font-mono text-[12px] tracking-wide text-[var(--paper-tertiary)]"
        >
          <span className="hidden machine:inline">{"// "}</span>
          {when}
        </time>
      ) : null}

      <h1 className="mt-4 font-[family-name:var(--paper-display)] text-[clamp(1.85rem,4vw,2.75rem)] font-semibold leading-[1.15] tracking-tight text-foreground">
        <span className="hidden font-mono text-[0.55em] text-[var(--paper-tertiary)] machine:inline">
          #{" "}
        </span>
        {post.title}
      </h1>

      {post.excerpt ? (
        <p className="mt-4 text-lg leading-relaxed text-muted-foreground sm:text-xl">
          {post.excerpt}
        </p>
      ) : null}

      <div className="mt-8 flex flex-wrap items-center gap-3 border-b border-[var(--paper-stroke)] pb-8">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-foreground">
          {(post.authorName || "Q").slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-foreground">
            <span className="text-muted-foreground">By </span>
            <span className="font-medium">{post.authorName}</span>
            {post.authorRole ? (
              <span className="text-muted-foreground"> · {post.authorRole}</span>
            ) : null}
          </p>
        </div>
        {displayTags.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {displayTags.map((tag) => (
              <Link
                key={tag}
                href={`/blog/tags/${encodeURIComponent(tag)}`}
                className="rounded border border-[var(--paper-stroke)] bg-[var(--paper-muted)] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--paper-tertiary)] transition-colors hover:text-foreground"
              >
                {tag}
              </Link>
            ))}
          </div>
        ) : null}
      </div>
    </header>
  );
}
