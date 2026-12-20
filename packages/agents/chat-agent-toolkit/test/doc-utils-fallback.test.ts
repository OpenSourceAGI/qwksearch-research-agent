/**
 * @fileoverview Unit tests for search fallback docs and text chunking.
 */
import { describe, expect, it } from "vitest";
import {
  buildFallbackDocs,
  normalizeSourcesOutput,
  processDocs,
  rerankDocs,
} from "../src/tools/search/doc-utils";
import { splitTextIntoChunks } from "../src/tools/search/document";

describe("buildFallbackDocs", () => {
  it("builds a Google fallback for a query", () => {
    const [doc] = buildFallbackDocs("climate change");
    expect(doc.metadata.title).toBe("Search results for: climate change");
    expect(doc.metadata.url).toContain(
      encodeURIComponent("climate change"),
    );
    expect(doc.metadata.source).toBe("Google Search");
  });

  it("uses a default query when the input is blank", () => {
    const [doc] = buildFallbackDocs("   ");
    expect(doc.metadata.title).toContain("web search");
  });
});

describe("normalizeSourcesOutput", () => {
  it("passes through a non-empty document array", () => {
    const docs = [
      { pageContent: "a", metadata: { title: "A", url: "https://a" } },
    ];
    expect(normalizeSourcesOutput(docs, "q")).toBe(docs);
  });

  it("falls back for empty or non-array output", () => {
    expect(normalizeSourcesOutput([], "q")).toEqual(buildFallbackDocs("q"));
    expect(normalizeSourcesOutput(null, "q")).toEqual(buildFallbackDocs("q"));
  });
});

describe("splitTextIntoChunks", () => {
  it("returns an empty list for blank input", () => {
    expect(splitTextIntoChunks("")).toEqual([]);
    expect(splitTextIntoChunks("   ")).toEqual([]);
  });

  it("returns a single chunk when text fits", () => {
    expect(splitTextIntoChunks("short text", 100, 10)).toEqual(["short text"]);
  });

  it("splits on whitespace with overlap", () => {
    const text = "one two three four five six seven eight nine ten";
    const chunks = splitTextIntoChunks(text, 20, 5);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.join(" ")).toContain("one");
    expect(chunks.at(-1)).toContain("ten");
  });
});

describe("processDocs / rerankDocs", () => {
  it("formats numbered docs for the prompt", () => {
    expect(
      processDocs([
        { pageContent: "alpha", metadata: { title: "A" } },
        { pageContent: "beta", metadata: { title: "B" } },
      ]),
    ).toBe("1. A alpha\n2. B beta");
  });

  it("returns early when there are no docs or uploads", async () => {
    await expect(rerankDocs("q", [], [], "speed")).resolves.toEqual([]);
  });

  it("keeps uploads and skips web rerank for summarize", async () => {
    const docs = [
      { pageContent: "web", metadata: { title: "Web" } },
      { pageContent: "", metadata: { title: "Empty" } },
    ];
    const result = await rerankDocs("Summarize", docs, [], "balanced", undefined, [
      { title: "Upload", content: "file body" },
      { title: "Image", content: "", image: "data:image/png;base64,xx" },
    ]);
    // Summarize keeps uploaded text docs plus the original web docs (unfiltered).
    expect(result).toEqual([
      { pageContent: "file body", metadata: { title: "Upload", url: "File" } },
      ...docs,
    ]);
  });

  it("combines file docs with non-empty web docs", async () => {
    const result = await rerankDocs(
      "climate",
      [
        { pageContent: "web", metadata: { title: "Web" } },
        { pageContent: "", metadata: { title: "Empty" } },
      ],
      [],
      "quality",
      undefined,
      [{ title: "Note", content: "notes" }],
    );
    expect(result).toHaveLength(2);
    expect(result[0].metadata.title).toBe("Note");
    expect(result[1].metadata.title).toBe("Web");
  });
});
