import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockArticleGet } = vi.hoisted(() => ({
  mockArticleGet: vi.fn(),
}));

vi.mock("@/app/api/doc/article/route", () => ({
  GET: mockArticleGet,
}));

vi.mock("@/lib/cors", () => ({
  withCors: (handler: (req: Request) => Promise<Response>) => handler,
  corsPreflight: () => new Response(null, { status: 204 }),
}));

import { POST } from "../route";

beforeEach(() => {
  vi.clearAllMocks();
  mockArticleGet.mockResolvedValue(
    Response.json({
      cached: false,
      article: {
        title: "Example",
        url: "https://example.com",
        html: "<p>Hi</p>",
      },
    }),
  );
});

describe("POST /api/play/extract", () => {
  it("rejects invalid JSON", async () => {
    const res = await POST(
      new Request("http://localhost/api/play/extract", {
        method: "POST",
        body: "not-json",
        headers: { "Content-Type": "application/json" },
      }),
    );
    expect(res.status).toBe(400);
  });

  it("rejects missing url", async () => {
    const res = await POST(
      new Request("http://localhost/api/play/extract", {
        method: "POST",
        body: JSON.stringify({ mode: "balanced" }),
        headers: { "Content-Type": "application/json" },
      }),
    );
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toMatch(/url/i);
  });

  it("forwards a mapped GET to the article handler", async () => {
    const res = await POST(
      new Request("http://localhost/api/play/extract", {
        method: "POST",
        body: JSON.stringify({
          url: "https://example.com/article",
          mode: "full",
          objective: "summarize claims",
        }),
        headers: { "Content-Type": "application/json" },
      }),
    );
    expect(res.status).toBe(200);
    expect(mockArticleGet).toHaveBeenCalledTimes(1);
    const articleReq = mockArticleGet.mock.calls[0][0] as Request;
    const url = new URL(articleReq.url);
    expect(url.pathname).toBe("/api/doc/article");
    expect(url.searchParams.get("url")).toBe("https://example.com/article");
    const data = await res.json();
    expect(data.article.title).toBe("Example");
  });
});
