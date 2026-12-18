"use client";

/**
 * Blog posts directory: search + grid/list toggle (Untitled marketing blog
 * index pattern) over server-fetched published posts.
 */
import { useMemo, useState } from "react";
import type { BlogPostRow } from "@/lib/blog/posts";
import { BlogPostCard } from "./BlogPostCard";

export function BlogIndex({
  posts,
  initialQuery = "",
  tag,
}: {
  posts: BlogPostRow[];
  initialQuery?: string;
  tag?: string | null;
}) {
  const [q, setQ] = useState(initialQuery);
  const [layout, setLayout] = useState<"grid" | "list">("grid");

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return posts;
    return posts.filter((post) => {
      const hay = [
        post.title,
        post.excerpt ?? "",
        post.slug,
        ...(Array.isArray(post.tags) ? post.tags : []),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(needle);
    });
  }, [posts, q]);

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-xl">
          <p className="mb-2 text-sm font-medium text-muted-foreground">
            {tag === "paper" ? "Paper releases" : "Blog posts"}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            {tag === "paper"
              ? "Research papers & benchmarks"
              : tag
                ? `Topic: ${tag}`
                : "Latest articles"}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            {tag === "paper"
              ? "Corporate paper-release posts with rails layout, figures, and Human/Machine reading modes."
              : "Product updates, research notes, and how we build the research agent."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-border p-0.5">
            <button
              type="button"
              aria-pressed={layout === "grid"}
              onClick={() => setLayout("grid")}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                layout === "grid"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Grid
            </button>
            <button
              type="button"
              aria-pressed={layout === "list"}
              onClick={() => setLayout("list")}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                layout === "list"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              List
            </button>
          </div>
        </div>
      </div>

      <div className="mb-8">
        <label className="sr-only" htmlFor="blog-search">
          Search posts
        </label>
        <input
          id="blog-search"
          type="search"
          placeholder="Search posts…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="w-full max-w-md rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-secondary/20 px-6 py-16 text-center">
          <p className="text-base font-medium text-foreground">No matching posts</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Try another search{tag ? " or clear the topic filter" : ""}.
          </p>
        </div>
      ) : layout === "grid" ? (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((post) => (
            <BlogPostCard key={post.id} post={post} layout="grid" />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {filtered.map((post) => (
            <BlogPostCard key={post.id} post={post} layout="list" />
          ))}
        </div>
      )}
    </div>
  );
}
