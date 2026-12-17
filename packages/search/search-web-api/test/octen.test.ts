import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  configureOctenApiKey,
  extractOcten,
  getOctenApiKey,
  isOctenConfigured,
  searchOcten,
} from "../src/search/octen";
import { octen as octenEngine } from "../src/sources/general/octen";

const originalFetch = globalThis.fetch;
const originalEnv = process.env.OCTEN_API_KEY;

afterEach(() => {
  globalThis.fetch = originalFetch;
  configureOctenApiKey(undefined);
  if (originalEnv === undefined) delete process.env.OCTEN_API_KEY;
  else process.env.OCTEN_API_KEY = originalEnv;
  vi.restoreAllMocks();
});

beforeEach(() => {
  delete process.env.OCTEN_API_KEY;
  configureOctenApiKey(undefined);
});

describe("octen key resolution", () => {
  it("prefers an explicit apiKey over config and env", () => {
    process.env.OCTEN_API_KEY = "env-key";
    configureOctenApiKey("config-key");
    expect(getOctenApiKey("user-key")).toBe("user-key");
    expect(isOctenConfigured("user-key")).toBe(true);
  });

  it("prefers configureOctenApiKey over env", () => {
    process.env.OCTEN_API_KEY = "env-key";
    configureOctenApiKey("config-key");
    expect(getOctenApiKey()).toBe("config-key");
  });

  it("falls back to OCTEN_API_KEY env", () => {
    process.env.OCTEN_API_KEY = "env-key";
    expect(getOctenApiKey()).toBe("env-key");
    expect(isOctenConfigured()).toBe(true);
  });

  it("reports unconfigured when nothing is set", () => {
    expect(getOctenApiKey()).toBe("");
    expect(isOctenConfigured()).toBe(false);
  });
});

describe("searchOcten", () => {
  it("throws when no key is available", async () => {
    await expect(searchOcten("hello")).rejects.toThrow(/Octen API key not configured/);
  });

  it("maps Octen hits into title/url/content results", async () => {
    globalThis.fetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          code: 0,
          msg: "success",
          data: {
            query: "hello",
            results: [
              {
                title: "Hello World",
                url: "https://example.com/hello",
                highlight: "A greeting page",
                authors: "Example",
                time_published: "2026-01-01T00:00:00Z",
              },
            ],
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ) as any;

    const res = await searchOcten("hello", { apiKey: "test-key", count: 5 });
    expect(res.results).toHaveLength(1);
    expect(res.results[0]).toMatchObject({
      title: "Hello World",
      url: "https://example.com/hello",
      content: "A greeting page",
      authors: "Example",
    });

    expect(globalThis.fetch).toHaveBeenCalledWith(
      "https://api.octen.ai/search",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ "x-api-key": "test-key" }),
      }),
    );
  });

  it("surfaces HTTP failures", async () => {
    globalThis.fetch = vi.fn(async () =>
      new Response(JSON.stringify({ code: 401, msg: "Invalid API Key" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
    ) as any;

    await expect(searchOcten("q", { apiKey: "bad" })).rejects.toThrow(/401/);
  });
});

describe("extractOcten", () => {
  it("posts urls and maps extract results", async () => {
    globalThis.fetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          code: 0,
          data: {
            results: [
              {
                url: "https://example.com",
                status: "success",
                title: "Example",
                full_content: "# Example",
              },
            ],
          },
        }),
        { status: 200 },
      ),
    ) as any;

    const results = await extractOcten("https://example.com", { apiKey: "k" });
    expect(results[0]).toEqual({
      url: "https://example.com",
      status: "success",
      title: "Example",
      content: "# Example",
      error: undefined,
    });
  });
});

describe("octen engine adapter", () => {
  it("returns [] when no key is configured", async () => {
    expect(await octenEngine("query", 1)).toEqual([]);
    expect(globalThis.fetch).toBe(originalFetch);
  });

  it("returns mapped engine results when configured", async () => {
    configureOctenApiKey("k");
    globalThis.fetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          code: 0,
          data: {
            results: [
              { title: "T", url: "https://a.example", highlight: "snippet" },
            ],
          },
        }),
        { status: 200 },
      ),
    ) as any;

    const results = await octenEngine("q", 1);
    expect(results).toEqual([
      expect.objectContaining({
        title: "T",
        url: "https://a.example",
        content: "snippet",
        engine: "octen",
      }),
    ]);
  });
});
