import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockGet } = vi.hoisted(() => ({
  mockGet: vi.fn(),
}));

vi.mock("research-agent-ui/api", () => ({
  createSearchHandler: () => ({ GET: mockGet }),
}));

vi.mock("@/lib/cors", () => ({
  withCors: (handler: (req: Request) => Promise<Response>) => handler,
  corsPreflight: () => new Response(null, { status: 204 }),
}));

import { POST } from "../route";

beforeEach(() => {
  vi.clearAllMocks();
  mockGet.mockResolvedValue(
    Response.json({
      results: [{ title: "Example", url: "https://example.com", content: "Hi" }],
      elapsedTime: 42,
    }),
  );
});

describe("POST /api/play/search", () => {
  it("rejects invalid JSON", async () => {
    const res = await POST(
      new Request("http://localhost/api/play/search", {
        method: "POST",
        body: "not-json",
        headers: { "Content-Type": "application/json" },
      }),
    );
    expect(res.status).toBe(400);
  });

  it("rejects empty query", async () => {
    const res = await POST(
      new Request("http://localhost/api/play/search", {
        method: "POST",
        body: JSON.stringify({ query: "", mode: "fast", category: "general" }),
        headers: { "Content-Type": "application/json" },
      }),
    );
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toMatch(/query/i);
  });

  it("forwards a mapped GET to the agent search handler", async () => {
    const res = await POST(
      new Request("http://localhost/api/play/search", {
        method: "POST",
        body: JSON.stringify({
          query: "AI chips",
          category: "news",
          mode: "deep",
          domains: ["techcrunch.com"],
          recency: "week",
        }),
        headers: { "Content-Type": "application/json" },
      }),
    );
    expect(res.status).toBe(200);
    expect(mockGet).toHaveBeenCalledTimes(1);
    const agentReq = mockGet.mock.calls[0][0] as Request;
    const url = new URL(agentReq.url);
    expect(url.pathname).toBe("/api/agent/search");
    expect(url.searchParams.get("q")).toBe("AI chips site:techcrunch.com");
    expect(url.searchParams.get("cat")).toBe("news");
    expect(url.searchParams.get("recency")).toBe("week");
    expect(url.searchParams.get("publicInstances")).toBe("true");
    const data = await res.json();
    expect(data.results).toHaveLength(1);
  });
});
