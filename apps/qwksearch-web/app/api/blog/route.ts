/**
 * Public blog listing — published posts only.
 */
import { NextRequest, NextResponse } from "next/server";
import { listBlogPosts } from "@/lib/blog/posts";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const page = Number(req.nextUrl.searchParams.get("page") ?? "1");
  const limit = Number(req.nextUrl.searchParams.get("limit") ?? "24");
  const q = req.nextUrl.searchParams.get("q") ?? undefined;
  const tag = req.nextUrl.searchParams.get("tag") ?? undefined;

  try {
    const result = await listBlogPosts({
      status: "published",
      page,
      limit,
      q: q || undefined,
      tag: tag || undefined,
    });
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to list posts";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
