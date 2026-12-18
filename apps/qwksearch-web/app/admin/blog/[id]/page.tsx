"use client";

/**
 * Admin blog editor: edit fields (incl. tags / author bio), save, publish, delete.
 */
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { slugify } from "@/lib/blog/slug";

type Status = "draft" | "published";

type Post = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  content: string;
  coverImageUrl: string | null;
  authorName: string;
  authorRole: string | null;
  authorBio: string | null;
  tags: string[] | null;
  status: Status;
  publishedAt: string | null;
  updatedAt: string;
};

const inputClass =
  "w-full border border-gray-300 dark:border-gray-700 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500";

const labelClass = "text-xs font-medium text-gray-700 dark:text-gray-300";

export default function AdminBlogEditPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [post, setPost] = useState<Post | null>(null);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [excerpt, setExcerpt] = useState("");
  const [content, setContent] = useState("");
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [authorName, setAuthorName] = useState("QwkSearch");
  const [authorRole, setAuthorRole] = useState("");
  const [authorBio, setAuthorBio] = useState("");
  const [tags, setTags] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/blog/${id}`);
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.error ?? `HTTP ${res.status}`);
      const next = payload.post as Post;
      setPost(next);
      setTitle(next.title);
      setSlug(next.slug);
      setExcerpt(next.excerpt ?? "");
      setContent(next.content ?? "");
      setCoverImageUrl(next.coverImageUrl ?? "");
      setAuthorName(next.authorName);
      setAuthorRole(next.authorRole ?? "");
      setAuthorBio(next.authorBio ?? "");
      setTags(Array.isArray(next.tags) ? next.tags.join(", ") : "");
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load post");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  function onTitleChange(value: string) {
    setTitle(value);
    if (!slugTouched) setSlug(slugify(value));
  }

  function tagsPayload(): string[] {
    return tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
  }

  async function save(status?: Status) {
    setBusy(status ?? "save");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/blog/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          slug,
          excerpt: excerpt || null,
          content,
          coverImageUrl: coverImageUrl || null,
          authorName,
          authorRole: authorRole || null,
          authorBio: authorBio || null,
          tags: tagsPayload(),
          ...(status ? { status } : {}),
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.error ?? `HTTP ${res.status}`);
      const next = payload.post as Post;
      setPost(next);
      setSlug(next.slug);
      setTags(Array.isArray(next.tags) ? next.tags.join(", ") : "");
      setNotice(
        status === "published"
          ? "Published"
          : status === "draft"
            ? "Moved to draft"
            : "Saved",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!confirm("Delete this post permanently?")) return;
    setBusy("delete");
    setError(null);
    try {
      const res = await fetch(`/api/admin/blog/${id}`, { method: "DELETE" });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.error ?? `HTTP ${res.status}`);
      router.push("/admin/blog");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete");
      setBusy(null);
    }
  }

  if (loading) {
    return <p className="text-sm text-gray-500">Loading…</p>;
  }

  if (!post) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-red-600">{error ?? "Post not found"}</p>
        <Link href="/admin/blog" className="text-sm text-blue-600 hover:underline">
          ← Back to blog
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            href="/admin/blog"
            className="text-xs text-gray-500 hover:text-gray-800 dark:hover:text-gray-200"
          >
            ← All posts
          </Link>
          <h1 className="mt-1 text-xl font-semibold">Edit post</h1>
          <p className="mt-1 text-xs text-gray-500">
            Status: <span className="font-medium">{post.status}</span>
            {post.status === "published" ? (
              <>
                {" · "}
                <Link
                  href={`/blog/${post.slug}`}
                  className="text-blue-600 dark:text-blue-400 hover:underline"
                  target="_blank"
                >
                  View live
                </Link>
              </>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!!busy}
            onClick={() => void save()}
            className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm dark:border-gray-700 disabled:opacity-50"
          >
            {busy === "save" ? "Saving…" : "Save"}
          </button>
          {post.status === "published" ? (
            <button
              type="button"
              disabled={!!busy}
              onClick={() => void save("draft")}
              className="rounded-lg border border-amber-300 px-3 py-1.5 text-sm text-amber-800 dark:border-amber-800 dark:text-amber-300 disabled:opacity-50"
            >
              {busy === "draft" ? "…" : "Unpublish"}
            </button>
          ) : (
            <button
              type="button"
              disabled={!!busy}
              onClick={() => void save("published")}
              className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              {busy === "published" ? "Publishing…" : "Publish"}
            </button>
          )}
          <button
            type="button"
            disabled={!!busy}
            onClick={() => void remove()}
            className="rounded-lg border border-red-300 px-3 py-1.5 text-sm text-red-700 dark:border-red-900 dark:text-red-300 disabled:opacity-50"
          >
            {busy === "delete" ? "…" : "Delete"}
          </button>
        </div>
      </div>

      {error ? (
        <p className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="rounded border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800 dark:border-green-900 dark:bg-green-950/40 dark:text-green-300">
          {notice}
        </p>
      ) : null}

      <div className="space-y-4">
        <div className="space-y-1">
          <label className={labelClass} htmlFor="blog-title">
            Title
          </label>
          <input
            id="blog-title"
            className={inputClass}
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
          />
        </div>

        <div className="space-y-1">
          <label className={labelClass} htmlFor="blog-slug">
            Slug
          </label>
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-400">/blog/</span>
            <input
              id="blog-slug"
              className={inputClass}
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className={labelClass} htmlFor="blog-tags">
            Tags
          </label>
          <input
            id="blog-tags"
            className={inputClass}
            placeholder="product, research, agents"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
          />
          <p className="text-[11px] text-gray-500">
            Comma-separated. Normalized to kebab-case. Include{" "}
            <code className="rounded bg-gray-100 px-1 dark:bg-gray-900">paper</code> to use the
            Parallel-style paper-release layout (rails, Human/Machine toggle). Seed slug{" "}
            <code className="rounded bg-gray-100 px-1 dark:bg-gray-900">
              qwk-citecomp-deep-research
            </code>{" "}
            also loads the demo benchmark figure.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <label className={labelClass} htmlFor="blog-author">
              Author
            </label>
            <input
              id="blog-author"
              className={inputClass}
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <label className={labelClass} htmlFor="blog-role">
              Author role
            </label>
            <input
              id="blog-role"
              className={inputClass}
              placeholder="Research lead"
              value={authorRole}
              onChange={(e) => setAuthorRole(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className={labelClass} htmlFor="blog-bio">
            Author bio
          </label>
          <textarea
            id="blog-bio"
            className={`${inputClass} min-h-[72px]`}
            value={authorBio}
            onChange={(e) => setAuthorBio(e.target.value)}
          />
        </div>

        <div className="space-y-1">
          <label className={labelClass} htmlFor="blog-cover">
            Cover image URL
          </label>
          <input
            id="blog-cover"
            className={inputClass}
            placeholder="https://… or /path"
            value={coverImageUrl}
            onChange={(e) => setCoverImageUrl(e.target.value)}
          />
        </div>

        <div className="space-y-1">
          <label className={labelClass} htmlFor="blog-excerpt">
            Excerpt
          </label>
          <textarea
            id="blog-excerpt"
            className={`${inputClass} min-h-[72px]`}
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
          />
        </div>

        <div className="space-y-1">
          <label className={labelClass} htmlFor="blog-content">
            Content (Markdown)
          </label>
          <textarea
            id="blog-content"
            className={`${inputClass} min-h-[320px] font-mono text-[13px] leading-relaxed`}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            spellCheck
          />
        </div>
      </div>
    </div>
  );
}
