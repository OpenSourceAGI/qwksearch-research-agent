import { describe, expect, it, vi } from "vitest";
import { clipText, fetchPageHTML, preparePage } from "../src/llm/page-text";

const res = (body: string, init: { status?: number; type?: string | null } = {}) =>
  ({
    ok: (init.status ?? 200) < 400,
    status: init.status ?? 200,
    headers: { get: (k: string) => (k.toLowerCase() === "content-type" ? (init.type === undefined ? "text/html; charset=utf-8" : init.type) : null) },
    text: async () => body,
  }) as unknown as Response;

describe("clipText", () => {
  it("returns short text whole, including at exactly max", () => {
    expect(clipText("abc", 10)).toBe("abc");
    expect(clipText("abcde", 5)).toBe("abcde");
  });
  it("keeps 3/4 head and 1/4 tail around a marker", () => {
    const text = "H".repeat(100) + "M".repeat(100) + "T".repeat(100);
    const out = clipText(text, 40);
    expect(out).toBe(`${"H".repeat(30)}\n[…]\n${"T".repeat(10)}`);
  });
  it("works with a max of 0", () => {
    expect(clipText("abc", 0)).toBe("\n[…]\n");
  });
});

describe("fetchPageHTML", () => {
  it("rejects invalid and non-http URLs without fetching", async () => {
    const f = vi.fn();
    await expect(fetchPageHTML("not a url", f as any)).rejects.toThrow(/not a valid URL/);
    await expect(fetchPageHTML("file:///etc/passwd", f as any)).rejects.toThrow(/http\(s\)/);
    await expect(fetchPageHTML("javascript:alert(1)", f as any)).rejects.toThrow();
    expect(f).not.toHaveBeenCalled();
  });
  it("returns the body and sends a user agent and abort signal", async () => {
    const f = vi.fn().mockResolvedValue(res("<p>hi</p>"));
    await expect(fetchPageHTML("https://example.com/a", f as any)).resolves.toBe("<p>hi</p>");
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("https://example.com/a");
    expect(init.redirect).toBe("follow");
    expect(init.headers["User-Agent"]).toMatch(/extract-cite/);
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });
  it("throws on HTTP errors", async () => {
    const f = vi.fn().mockResolvedValue(res("", { status: 503 }));
    await expect(fetchPageHTML("https://example.com", f as any)).rejects.toThrow("HTTP 503");
  });
  it("rejects non-page content types but allows xml, text and a missing type", async () => {
    await expect(fetchPageHTML("https://e.com", vi.fn().mockResolvedValue(res("{}", { type: "application/json; charset=utf-8" })) as any)).rejects.toThrow(
      "not a webpage (application/json)");
    await expect(fetchPageHTML("https://e.com", vi.fn().mockResolvedValue(res("x", { type: "application/xhtml+xml" })) as any)).resolves.toBe("x");
    await expect(fetchPageHTML("https://e.com", vi.fn().mockResolvedValue(res("x", { type: "text/plain" })) as any)).resolves.toBe("x");
    await expect(fetchPageHTML("https://e.com", vi.fn().mockResolvedValue(res("x", { type: "" })) as any)).resolves.toBe("x");
  });
  it("aborts a request that outlives the timeout", async () => {
    const f = vi.fn((_u: string, init: RequestInit) => new Promise((_r, reject) => {
      init.signal!.addEventListener("abort", () => reject(new Error("aborted")));
    }));
    await expect(fetchPageHTML("https://e.com", f as any, 10)).rejects.toThrow("aborted");
  });
  it("propagates network errors", async () => {
    const f = vi.fn().mockRejectedValue(new Error("ECONNRESET"));
    await expect(fetchPageHTML("https://e.com", f as any)).rejects.toThrow("ECONNRESET");
  });
});

describe("preparePage", () => {
  const html = `<html><head>
    <title>  The   Title </title>
    <meta name="author" content="Jane   Smith">
    <meta property="og:site_name" content="The Ledger">
    <meta name="viewport" content="width=device-width">
    <meta name="citation_doi" content="10.1/a">
    <meta name="author">
    <script type="application/ld+json">{ "@type": "Article",
      "author": "Jane" }</script>
    <style>.x{}</style></head>
    <body><nav>menu</nav><script>var secret=1</script><noscript>nojs</noscript>
      <p>Hello   <b>world</b>.</p><svg><text>icon</text></svg></body></html>`;

  it("collects the title, citation meta tags and JSON-LD", () => {
    const p = preparePage(html);
    expect(p.pageTitle).toBe("The Title");
    expect(p.meta.split("\n")).toEqual(["author: Jane Smith", "og:site_name: The Ledger", "citation_doi: 10.1/a"]);
    expect(p.jsonLd).toBe('{ "@type": "Article", "author": "Jane" }');
  });
  it("drops scripts, styles, noscript and svg from the text", () => {
    const { text } = preparePage(html);
    expect(text).toContain("Hello world.");
    for (const bad of ["secret", "nojs", "icon", ".x{}"]) expect(text).not.toContain(bad);
  });
  it("uses supplied text instead of the document body", () => {
    expect(preparePage(html, { text: "  given   text " }).text).toBe("given text");
  });
  it("treats an empty supplied text as supplied, not as missing", () => {
    expect(preparePage(html, { text: "" }).text).toBe("");
  });
  it("clips long text to maxChars and defaults to 12000", () => {
    const long = "w ".repeat(20000);
    expect(preparePage("<p>x</p>", { text: long }).text.length).toBeLessThanOrEqual(12000 + 8);
    expect(preparePage("<p>x</p>", { text: long, maxChars: 100 }).text.length).toBeLessThanOrEqual(108);
  });
  it("caps meta at 60 lines, each value at 300 chars, and JSON-LD at 4000", () => {
    const metas = Array.from({ length: 100 }, (_, i) => `<meta name="author" content="${i}${"x".repeat(500)}">`).join("");
    const ld = `<script type="application/ld+json">${"y".repeat(9000)}</script>`;
    const p = preparePage(`<html><head>${metas}${ld}</head><body>b</body></html>`);
    const lines = p.meta.split("\n");
    expect(lines).toHaveLength(60);
    expect(lines[0].length).toBeLessThanOrEqual("author: ".length + 300);
    expect(p.jsonLd).toHaveLength(4000);
  });
  it.each(["", "   ", "plain text only", "<p>fragment"])("does not throw on odd markup %j", (markup) => {
    expect(() => preparePage(markup)).not.toThrow();
    const p = preparePage(markup);
    expect(typeof p.text).toBe("string");
    expect(p.meta).toBe("");
  });
});
