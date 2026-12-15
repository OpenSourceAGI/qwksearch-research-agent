/**
 * Admin blog collection: list (any status) and create.
 */
import { NextRequest, NextResponse } from "next/server";
import { assertAdmin } from "@/lib/auth/admin";
import { getSession } from "@/lib/auth/session";
import {
  countBlogPostsByStatus,
  createBlogPost,
  listBlogPosts,
  type BlogPostInput,
  type BlogPostStatus,
} from "@/lib/blog/posts";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const guard = await assertAdmin();
  if (guard) return guard;

  const statusParam = req.nextUrl.searchParams.get("status") ?? "all";
  const status =
    statusParam === "all" || statusParam === "draft" || statusParam === "published"
      ? (statusParam as BlogPostStatus | "all")
      : null;
  if (!status) {
    return NextResponse.json({ error: "Unknown status" }, { status: 400 });
  }

  const page = Number(req.nextUrl.searchParams.get("page") ?? "1");
  const limit = Number(req.nextUrl.searchParams.get("limit") ?? "24");
  const q = req.nextUrl.searchParams.get("q") ?? undefined;
  const tag = req.nextUrl.searchParams.get("tag") ?? undefined;

  try {
    const [result, counts] = await Promise.all([
      listBlogPosts({ status, page, limit, q: q || undefined, tag: tag || undefined }),
      countBlogPostsByStatus(),
    ]);
    return NextResponse.json({ ...result, counts });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to list posts";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const guard = await assertAdmin();
  if (guard) return guard;

  let body: BlogPostInput;
  try {
    body = (await req.json()) as BlogPostInput;
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const session = await getSession();
  try {
    const post = await createBlogPost(body, session?.user?.id ?? null);
    return NextResponse.json({ post }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create post";
    const status = /required|too long|must be|Invalid/i.test(message) ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
