/**
 * Admin blog collection route: guard, list, create.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/admin", () => ({ assertAdmin: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ getSession: vi.fn() }));
vi.mock("@/lib/blog/posts", () => ({
  countBlogPostsByStatus: vi.fn(),
  createBlogPost: vi.fn(),
  listBlogPosts: vi.fn(),
}));

import { NextResponse } from "next/server";
import { assertAdmin } from "@/lib/auth/admin";
import { getSession } from "@/lib/auth/session";
import {
  countBlogPostsByStatus,
  createBlogPost,
  listBlogPosts,
} from "@/lib/blog/posts";
import { jsonRequest } from "../../../__tests__/helpers/fake-db";
import { GET, POST } from "../route";

const mockAssertAdmin = assertAdmin as unknown as ReturnType<typeof vi.fn>;
const mockGetSession = getSession as unknown as ReturnType<typeof vi.fn>;
const mockList = listBlogPosts as unknown as ReturnType<typeof vi.fn>;
const mockCreate = createBlogPost as unknown as ReturnType<typeof vi.fn>;
const mockCounts = countBlogPostsByStatus as unknown as ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.clearAllMocks();
  mockAssertAdmin.mockResolvedValue(null);
  mockGetSession.mockResolvedValue({ user: { id: "u1", email: "a@b.co" } });
  mockList.mockResolvedValue({ posts: [], page: 1, limit: 24, total: 0, pageCount: 1 });
  mockCounts.mockResolvedValue({ draft: 0, published: 0 });
});

const getRequest = (query = "") =>
  ({ nextUrl: new URL(`http://localhost/api/admin/blog${query}`) }) as any;

describe("GET /api/admin/blog", () => {
  it("returns 401/403 when assertAdmin fails", async () => {
    mockAssertAdmin.mockResolvedValue(NextResponse.json({ error: "Unauthorized" }, { status: 401 }));
    const res = await GET(getRequest());
    expect(res.status).toBe(401);
  });

  it("lists posts with counts", async () => {
    mockList.mockResolvedValue({
      posts: [{ id: "1", title: "Hi" }],
      page: 1,
      limit: 24,
      total: 1,
      pageCount: 1,
    });
    mockCounts.mockResolvedValue({ draft: 1, published: 0 });
    const res = await GET(getRequest("?status=draft"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.posts).toHaveLength(1);
    expect(body.counts.draft).toBe(1);
    expect(mockList).toHaveBeenCalledWith({
      status: "draft",
      page: 1,
      limit: 24,
      q: undefined,
      tag: undefined,
    });
  });
});

describe("POST /api/admin/blog", () => {
  it("creates a post for the session user", async () => {
    mockCreate.mockResolvedValue({ id: "p1", title: "Hello", slug: "hello" });
    const res = await POST(
      jsonRequest("http://localhost/api/admin/blog", "POST", {
        title: "Hello",
        content: "Body",
      }),
    );
    expect(res.status).toBe(201);
    expect(mockCreate).toHaveBeenCalledWith(
      { title: "Hello", content: "Body" },
      "u1",
    );
  });

  it("maps validation errors to 400", async () => {
    mockCreate.mockRejectedValue(new Error("Title is required"));
    const res = await POST(
      jsonRequest("http://localhost/api/admin/blog", "POST", { title: "" }),
    );
    expect(res.status).toBe(400);
  });
});
