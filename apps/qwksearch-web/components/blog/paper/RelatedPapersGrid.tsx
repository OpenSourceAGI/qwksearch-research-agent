import Link from "next/link";
import type { BlogPostRow } from "@/lib/blog/posts";
import { isPaperPost } from "@/lib/blog/is-paper-post";

function formatMonoDate(value: Date | string | number | null | undefined): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function RelatedPapersGrid({ posts }: { posts: BlogPostRow[] }) {
  if (!posts.length) return null;

  return (
    <section className="mt-16 border-t border-[var(--paper-stroke)] pb-24 pt-10">
      <div className="mb-6 flex items-end justify-between gap-4 px-[var(--paper-space-24)]">
        <h2 className="font-[family-name:var(--paper-display)] text-xl font-semibold tracking-tight">
          <span className="hidden font-mono text-sm text-[var(--paper-tertiary)] machine:inline">
            ##{" "}
          </span>
          Related papers & posts
        </h2>
        <Link
          href="/blog/tags/paper"
          className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--paper-tertiary)] hover:text-foreground"
        >
          View all →
        </Link>
      </div>

      <div className="grid border-y border-[var(--paper-stroke)] sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((post) => {
          const when = formatMonoDate(post.publishedAt ?? post.createdAt);
          const tags = (Array.isArray(post.tags) ? post.tags : []).filter(
            (t) => t !== "paper" && t !== "paper-release",
          );
          const paper = isPaperPost(post);

          return (
            <Link
              key={post.id}
              href={`/blog/${post.slug}`}
              className="group relative -ml-px border-l border-[var(--paper-stroke)] bg-background p-5 transition-colors hover:bg-[var(--paper-muted)] sm:p-6"
            >
              <div className="relative mb-4 aspect-[16/10] overflow-hidden border border-[var(--paper-stroke)] bg-secondary machine:hidden">
                {post.coverImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={post.coverImageUrl}
                    alt=""
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-secondary via-background to-muted">
                    <span className="font-[family-name:var(--paper-display)] text-2xl text-muted-foreground/35">
                      Q
                    </span>
                  </div>
                )}
              </div>

              {when ? (
                <p className="font-mono text-[11px] text-[var(--paper-tertiary)]">
                  <span className="hidden machine:inline">{"- "}</span>
                  {when}
                </p>
              ) : null}

              <h3 className="mt-2 font-[family-name:var(--paper-display)] text-base font-semibold leading-snug tracking-tight group-hover:text-foreground">
                <span className="hidden font-mono text-xs text-[var(--paper-tertiary)] machine:inline">
                  ###{" "}
                </span>
                {post.title}
              </h3>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {paper ? (
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--paper-accent)]">
                    Paper
                  </span>
                ) : null}
                {tags.slice(0, 2).map((tag) => (
                  <span
                    key={tag}
                    className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--paper-tertiary)]"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              <p className="mt-3 text-xs text-muted-foreground">
                <span className="hidden machine:inline">Author: </span>
                By {post.authorName}
              </p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
