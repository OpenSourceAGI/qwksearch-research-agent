import type { BlogPostRow } from "./posts";

/** Tags that switch `/blog/[slug]` to the paper-release layout. */
export const PAPER_TAGS = ["paper", "paper-release"] as const;

export function isPaperPost(
  post: Pick<BlogPostRow, "tags"> | { tags?: string[] | null },
): boolean {
  const tags = Array.isArray(post.tags) ? post.tags : [];
  return tags.some((tag) =>
    (PAPER_TAGS as readonly string[]).includes(tag.toLowerCase()),
  );
}
