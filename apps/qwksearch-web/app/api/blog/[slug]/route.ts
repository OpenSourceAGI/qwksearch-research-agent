/**
 * Public blog post by slug — published only.
 */
import { NextRequest, NextResponse } from "next/server";
import { getBlogPostBySlug } from "@/lib/blog/posts";

export const runtime = "nodejs";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  try {
    const post = await getBlogPostBySlug(slug, { publishedOnly: true });
    if (!post) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ post });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load post";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
