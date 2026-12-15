/**
 * Admin blog item: get, update (incl. publish), delete.
 */
import { NextRequest, NextResponse } from "next/server";
import { assertAdmin } from "@/lib/auth/admin";
import { getSession } from "@/lib/auth/session";
import {
  deleteBlogPost,
  getBlogPostById,
  updateBlogPost,
  type BlogPostInput,
} from "@/lib/blog/posts";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Ctx) {
  const guard = await assertAdmin();
  if (guard) return guard;

  const { id } = await params;
  try {
    const post = await getBlogPostById(id);
    if (!post) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ post });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load post";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const guard = await assertAdmin();
  if (guard) return guard;

  const { id } = await params;
  let body: BlogPostInput;
  try {
    body = (await req.json()) as BlogPostInput;
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const session = await getSession();
  try {
    const post = await updateBlogPost(id, body, session?.user?.id ?? null);
    if (!post) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ post });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update post";
    const status = /required|too long|must be|Invalid/i.test(message) ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const guard = await assertAdmin();
  if (guard) return guard;

  const { id } = await params;
  try {
    const ok = await deleteBlogPost(id);
    if (!ok) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete post";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
