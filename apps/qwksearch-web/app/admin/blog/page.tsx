"use client";

/**
 * Admin blog index: list drafts/published posts, create new, jump to edit.
 */
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Status = "draft" | "published";

type Post = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  status: Status;
  authorName: string;
  tags?: string[] | null;
  publishedAt: string | null;
  updatedAt: string;
  createdAt: string;
};

type Payload = {
  posts: Post[];
  page: number;
  pageCount: number;
  total: number;
  counts: Record<Status, number>;
};

const TABS: { value: Status | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "draft", label: "Drafts" },
  { value: "published", label: "Published" },
];

const BADGE: Record<Status, string> = {
  draft: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  published: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300",
};

function when(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export default function AdminBlogPage() {
  const router = useRouter();
  const [tab, setTab] = useState<Status | "all">("all");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/blog?status=${tab}&page=${page}`);
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.error ?? `HTTP ${res.status}`);
      setData(payload);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load posts");
    } finally {
      setLoading(false);
    }
  }, [tab, page]);

  useEffect(() => {
    void load();
  }, [load]);

  async function createPost() {
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/blog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Untitled post",
          content: "",
          status: "draft",
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.error ?? `HTTP ${res.status}`);
      router.push(`/admin/blog/${payload.post.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create post");
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Blog</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Create, edit, and publish posts shown on{" "}
            <Link href="/blog" className="text-blue-600 dark:text-blue-400 hover:underline">
              /blog
            </Link>
            .
          </p>
        </div>
        <button
          type="button"
          onClick={() => void createPost()}
          disabled={creating}
          className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {creating ? "Creating…" : "New post"}
        </button>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-gray-200 dark:border-gray-800 pb-3">
        {TABS.map(({ value, label }) => {
          const count =
            value === "all"
              ? (data?.counts.draft ?? 0) + (data?.counts.published ?? 0)
              : data?.counts[value];
          return (
            <button
              key={value}
              type="button"
              onClick={() => {
                setTab(value);
                setPage(1);
              }}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                tab === value
                  ? "bg-gray-900 text-white dark:bg-gray-100 dark:text-gray-900"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300"
              }`}
            >
              {label}
              {typeof count === "number" ? ` (${count})` : ""}
            </button>
          );
        })}
      </div>

      {error ? (
        <p className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </p>
      ) : null}

      {loading && !data ? (
        <p className="text-sm text-gray-500">Loading…</p>
      ) : !data?.posts.length ? (
        <div className="rounded-xl border border-dashed border-gray-300 dark:border-gray-700 px-6 py-12 text-center">
          <p className="text-sm font-medium">No posts in this tab</p>
          <p className="mt-1 text-xs text-gray-500">Create a draft to get started.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500 dark:bg-gray-900 dark:text-gray-400">
              <tr>
                <th className="px-4 py-2.5 font-medium">Title</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Updated</th>
                <th className="px-4 py-2.5 font-medium">Slug</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
              {data.posts.map((post) => (
                <tr
                  key={post.id}
                  className="hover:bg-gray-50 dark:hover:bg-gray-900/50 cursor-pointer"
                  onClick={() => router.push(`/admin/blog/${post.id}`)}
                >
                  <td className="px-4 py-3">
                    <div className="font-medium">{post.title}</div>
                    {post.excerpt ? (
                      <div className="mt-0.5 line-clamp-1 text-xs text-gray-500">{post.excerpt}</div>
                    ) : null}
                    {Array.isArray(post.tags) && post.tags.length > 0 ? (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {post.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] text-gray-600 dark:bg-gray-800 dark:text-gray-300"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${BADGE[post.status]}`}>
                      {post.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">
                    {when(post.updatedAt)}
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-500 font-mono">/{post.slug}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && data.pageCount > 1 ? (
        <div className="flex items-center justify-between text-sm">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded border border-gray-300 px-3 py-1 disabled:opacity-40 dark:border-gray-700"
          >
            Previous
          </button>
          <span className="text-gray-500">
            Page {data.page} of {data.pageCount}
          </span>
          <button
            type="button"
            disabled={page >= data.pageCount}
            onClick={() => setPage((p) => p + 1)}
            className="rounded border border-gray-300 px-3 py-1 disabled:opacity-40 dark:border-gray-700"
          >
            Next
          </button>
        </div>
      ) : null}
    </div>
  );
}
