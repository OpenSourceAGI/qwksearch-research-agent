/**
 * @fileoverview Blog post repository for the marketing `/blog` section.
 * Public reads only return `published` rows; admin CRUD goes through the
 * same helpers with an explicit status filter.
 */
import { and, count, desc, eq, like, ne, or, sql, type SQL } from "drizzle-orm";
import { getQueryDB, type QueryDB } from "@/lib/database";
import {
  blogPosts,
  type BlogPostRow,
  type BlogPostStatus,
} from "@/lib/database/schema";
import { isValidSlug, slugify } from "./slug";

export type { BlogPostRow, BlogPostStatus };

export type BlogPostInput = {
  title?: string;
  slug?: string;
  excerpt?: string | null;
  content?: string;
  coverImageUrl?: string | null;
  authorName?: string;
  authorRole?: string | null;
  authorBio?: string | null;
  tags?: string[];
  status?: BlogPostStatus;
};

export type BlogListOptions = {
  status?: BlogPostStatus | "all";
  page?: number;
  limit?: number;
  /** Case-insensitive substring match on title/excerpt/slug. */
  q?: string;
  /** Match posts that include this tag (exact, case-insensitive). */
  tag?: string;
};

const DEFAULT_LIMIT = 24;
const MAX_LIMIT = 100;
const MAX_TITLE = 200;
const MAX_EXCERPT = 500;
const MAX_AUTHOR = 120;
const MAX_AUTHOR_ROLE = 120;
const MAX_AUTHOR_BIO = 800;
const MAX_COVER = 2000;
const MAX_CONTENT = 200_000;
const MAX_TAGS = 12;
const MAX_TAG_LEN = 40;
const MAX_SLUG_BASE = 120;

function now(): Date {
  return new Date();
}

function newId(): string {
  return crypto.randomUUID();
}

function clampLimit(raw?: number): number {
  if (!raw || Number.isNaN(raw)) return DEFAULT_LIMIT;
  return Math.min(MAX_LIMIT, Math.max(1, Math.floor(raw)));
}

function clampPage(raw?: number): number {
  if (!raw || Number.isNaN(raw)) return 1;
  return Math.max(1, Math.floor(raw));
}

export function normalizeTags(raw: unknown): string[] | { error: string } {
  if (raw === undefined || raw === null) return [];
  let list: unknown[];
  if (typeof raw === "string") {
    list = raw
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
  } else if (Array.isArray(raw)) {
    list = raw;
  } else {
    return { error: "Tags must be an array or comma-separated string" };
  }
  if (list.length > MAX_TAGS) return { error: `At most ${MAX_TAGS} tags` };
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    if (typeof item !== "string") return { error: "Each tag must be a string" };
    const tag = item.trim().toLowerCase().replace(/\s+/g, "-");
    if (!tag) continue;
    if (tag.length > MAX_TAG_LEN) return { error: "Tag is too long" };
    if (!/^[a-z0-9][a-z0-9-]*$/.test(tag)) {
      return { error: "Tags must be lowercase letters, numbers, and hyphens" };
    }
    if (seen.has(tag)) continue;
    seen.add(tag);
    out.push(tag);
  }
  return out;
}

export function validateBlogInput(
  input: BlogPostInput,
  { partial = false }: { partial?: boolean } = {},
): { ok: true; value: BlogPostInput } | { ok: false; error: string } {
  const title =
    typeof input.title === "string" ? input.title.trim() : partial ? undefined : "";
  if (!partial || title !== undefined) {
    if (!title || title.length < 1) return { ok: false, error: "Title is required" };
    if (title.length > MAX_TITLE) return { ok: false, error: "Title is too long" };
  }

  let slug: string | undefined;
  if (input.slug !== undefined) {
    const raw = typeof input.slug === "string" ? input.slug.trim() : "";
    slug = raw ? slugify(raw) : title ? slugify(title) : "";
    if (!slug || !isValidSlug(slug)) {
      return { ok: false, error: "Slug must be lowercase letters, numbers, and hyphens" };
    }
  } else if (!partial && title) {
    slug = slugify(title);
  }

  if (input.excerpt !== undefined && input.excerpt !== null) {
    if (typeof input.excerpt !== "string") return { ok: false, error: "Invalid excerpt" };
    if (input.excerpt.length > MAX_EXCERPT) return { ok: false, error: "Excerpt is too long" };
  }

  if (input.content !== undefined) {
    if (typeof input.content !== "string") return { ok: false, error: "Invalid content" };
    if (input.content.length > MAX_CONTENT) return { ok: false, error: "Content is too long" };
  }

  if (input.coverImageUrl !== undefined && input.coverImageUrl !== null) {
    if (typeof input.coverImageUrl !== "string") {
      return { ok: false, error: "Invalid cover image URL" };
    }
    const cover = input.coverImageUrl.trim();
    if (cover.length > MAX_COVER) return { ok: false, error: "Cover image URL is too long" };
    if (cover && !/^https?:\/\//i.test(cover) && !cover.startsWith("/")) {
      return { ok: false, error: "Cover image must be an http(s) or site-relative URL" };
    }
  }

  if (input.authorName !== undefined) {
    if (typeof input.authorName !== "string" || !input.authorName.trim()) {
      return { ok: false, error: "Author name is required" };
    }
    if (input.authorName.trim().length > MAX_AUTHOR) {
      return { ok: false, error: "Author name is too long" };
    }
  }

  if (input.authorRole !== undefined && input.authorRole !== null) {
    if (typeof input.authorRole !== "string") return { ok: false, error: "Invalid author role" };
    if (input.authorRole.length > MAX_AUTHOR_ROLE) {
      return { ok: false, error: "Author role is too long" };
    }
  }

  if (input.authorBio !== undefined && input.authorBio !== null) {
    if (typeof input.authorBio !== "string") return { ok: false, error: "Invalid author bio" };
    if (input.authorBio.length > MAX_AUTHOR_BIO) {
      return { ok: false, error: "Author bio is too long" };
    }
  }

  let tags: string[] | undefined;
  if (input.tags !== undefined) {
    const normalized = normalizeTags(input.tags);
    if ("error" in normalized) return { ok: false, error: normalized.error };
    tags = normalized;
  }

  if (input.status !== undefined && input.status !== "draft" && input.status !== "published") {
    return { ok: false, error: "Status must be draft or published" };
  }

  return {
    ok: true,
    value: {
      ...input,
      ...(title !== undefined ? { title } : {}),
      ...(slug !== undefined ? { slug } : {}),
      ...(input.excerpt !== undefined
        ? { excerpt: input.excerpt?.trim() || null }
        : {}),
      ...(input.coverImageUrl !== undefined
        ? { coverImageUrl: input.coverImageUrl?.trim() || null }
        : {}),
      ...(input.authorName !== undefined
        ? { authorName: input.authorName.trim() }
        : {}),
      ...(input.authorRole !== undefined
        ? { authorRole: input.authorRole?.trim() || null }
        : {}),
      ...(input.authorBio !== undefined
        ? { authorBio: input.authorBio?.trim() || null }
        : {}),
      ...(tags !== undefined ? { tags } : {}),
    },
  };
}

async function ensureUniqueSlug(
  db: QueryDB,
  slug: string,
  excludeId?: string,
): Promise<string> {
  let candidate = slug;
  let n = 2;
  for (;;) {
    const existing = await db
      .select({ id: blogPosts.id })
      .from(blogPosts)
      .where(
        excludeId
          ? and(eq(blogPosts.slug, candidate), ne(blogPosts.id, excludeId))
          : eq(blogPosts.slug, candidate),
      )
      .limit(1);
    if (existing.length === 0) return candidate;
    const base = slug.slice(0, Math.max(1, MAX_SLUG_BASE - String(n).length - 1));
    candidate = `${base}-${n}`;
    n += 1;
  }
}

function buildFilters(options: BlogListOptions): SQL | undefined {
  const parts: SQL[] = [];
  const status = options.status ?? "published";
  if (status !== "all") parts.push(eq(blogPosts.status, status));

  const q = options.q?.trim();
  if (q) {
    const pattern = `%${q.replace(/[%_]/g, "")}%`;
    parts.push(
      or(
        like(blogPosts.title, pattern),
        like(blogPosts.excerpt, pattern),
        like(blogPosts.slug, pattern),
      )!,
    );
  }

  const tag = options.tag?.trim().toLowerCase();
  if (tag) {
    // tags stored as JSON array text; LIKE is enough for exact token match.
    parts.push(like(blogPosts.tags, `%"${tag}"%`));
  }

  if (parts.length === 0) return undefined;
  if (parts.length === 1) return parts[0];
  return and(...parts);
}

export async function listBlogPosts(options: BlogListOptions = {}) {
  const db = getQueryDB();
  const page = clampPage(options.page);
  const limit = clampLimit(options.limit);
  const filter = buildFilters(options);

  const [rows, totalRow] = await Promise.all([
    db
      .select()
      .from(blogPosts)
      .where(filter)
      .orderBy(
        desc(sql`coalesce(${blogPosts.publishedAt}, ${blogPosts.createdAt})`),
        desc(blogPosts.createdAt),
      )
      .limit(limit)
      .offset((page - 1) * limit),
    db.select({ value: count() }).from(blogPosts).where(filter),
  ]);

  const total = totalRow[0]?.value ?? 0;
  return {
    posts: rows.map(normalizeRow),
    page,
    limit,
    total,
    pageCount: Math.max(1, Math.ceil(total / limit)),
  };
}

function normalizeRow(row: BlogPostRow): BlogPostRow {
  return {
    ...row,
    tags: Array.isArray(row.tags) ? row.tags : [],
  };
}

export async function getBlogPostBySlug(
  slug: string,
  { publishedOnly = true }: { publishedOnly?: boolean } = {},
): Promise<BlogPostRow | null> {
  const db = getQueryDB();
  const rows = await db
    .select()
    .from(blogPosts)
    .where(
      publishedOnly
        ? and(eq(blogPosts.slug, slug), eq(blogPosts.status, "published"))
        : eq(blogPosts.slug, slug),
    )
    .limit(1);
  return rows[0] ? normalizeRow(rows[0]) : null;
}

export async function getBlogPostById(id: string): Promise<BlogPostRow | null> {
  const db = getQueryDB();
  const rows = await db.select().from(blogPosts).where(eq(blogPosts.id, id)).limit(1);
  return rows[0] ? normalizeRow(rows[0]) : null;
}

export async function createBlogPost(
  input: BlogPostInput,
  actorId: string | null,
): Promise<BlogPostRow> {
  const parsed = validateBlogInput(input);
  if (!parsed.ok) throw new Error(parsed.error);
  if (!parsed.value.title) throw new Error("Title is required");

  const db = getQueryDB();
  const slug = await ensureUniqueSlug(
    db,
    parsed.value.slug ?? slugify(parsed.value.title),
  );
  const status = parsed.value.status ?? "draft";
  const stamp = now();
  const row = {
    id: newId(),
    slug,
    title: parsed.value.title,
    excerpt: parsed.value.excerpt ?? null,
    content: parsed.value.content ?? "",
    coverImageUrl: parsed.value.coverImageUrl ?? null,
    authorName: parsed.value.authorName ?? "QwkSearch",
    authorRole: parsed.value.authorRole ?? null,
    authorBio: parsed.value.authorBio ?? null,
    tags: parsed.value.tags ?? [],
    status,
    publishedAt: status === "published" ? stamp : null,
    createdBy: actorId,
    updatedBy: actorId,
    createdAt: stamp,
    updatedAt: stamp,
  };

  await db.insert(blogPosts).values(row);
  return normalizeRow(row as BlogPostRow);
}

export async function updateBlogPost(
  id: string,
  input: BlogPostInput,
  actorId: string | null,
): Promise<BlogPostRow | null> {
  const existing = await getBlogPostById(id);
  if (!existing) return null;

  const parsed = validateBlogInput(input, { partial: true });
  if (!parsed.ok) throw new Error(parsed.error);

  const db = getQueryDB();
  const nextStatus = parsed.value.status ?? existing.status;
  let publishedAt = existing.publishedAt;
  if (nextStatus === "published" && existing.status !== "published") {
    publishedAt = now();
  } else if (nextStatus === "draft") {
    publishedAt = null;
  }

  let nextSlug = existing.slug;
  if (parsed.value.slug) {
    nextSlug = await ensureUniqueSlug(db, parsed.value.slug, id);
  }

  const patch = {
    ...(parsed.value.title !== undefined ? { title: parsed.value.title } : {}),
    slug: nextSlug,
    ...(parsed.value.excerpt !== undefined ? { excerpt: parsed.value.excerpt } : {}),
    ...(parsed.value.content !== undefined ? { content: parsed.value.content } : {}),
    ...(parsed.value.coverImageUrl !== undefined
      ? { coverImageUrl: parsed.value.coverImageUrl }
      : {}),
    ...(parsed.value.authorName !== undefined
      ? { authorName: parsed.value.authorName }
      : {}),
    ...(parsed.value.authorRole !== undefined
      ? { authorRole: parsed.value.authorRole }
      : {}),
    ...(parsed.value.authorBio !== undefined
      ? { authorBio: parsed.value.authorBio }
      : {}),
    ...(parsed.value.tags !== undefined ? { tags: parsed.value.tags } : {}),
    status: nextStatus,
    publishedAt,
    updatedBy: actorId,
    updatedAt: now(),
  };

  await db.update(blogPosts).set(patch).where(eq(blogPosts.id, id));
  return normalizeRow({ ...existing, ...patch });
}

export async function deleteBlogPost(id: string): Promise<boolean> {
  const db = getQueryDB();
  const result = await db.delete(blogPosts).where(eq(blogPosts.id, id)).returning({
    id: blogPosts.id,
  });
  return result.length > 0;
}

export async function countBlogPostsByStatus() {
  const db = getQueryDB();
  const rows = await db
    .select({ status: blogPosts.status, value: count() })
    .from(blogPosts)
    .groupBy(blogPosts.status);
  const counts = { draft: 0, published: 0 };
  for (const row of rows) {
    if (row.status === "draft" || row.status === "published") {
      counts[row.status] = row.value;
    }
  }
  return counts;
}

/** Distinct tags from published posts for the listing sidebar/filter chips. */
export async function listPublishedTags(): Promise<string[]> {
  const db = getQueryDB();
  const rows = await db
    .select({ tags: blogPosts.tags })
    .from(blogPosts)
    .where(eq(blogPosts.status, "published"));
  const set = new Set<string>();
  for (const row of rows) {
    const tags = Array.isArray(row.tags) ? row.tags : [];
    for (const tag of tags) set.add(tag);
  }
  return [...set].sort();
}
