import { describe, expect, it } from "vitest";
import {
  matchCite,
  matchContent,
  matchCiteSearch,
  countByKind,
  listFixtures,
} from "../src/index";

describe("ACE-BENCH matchers", () => {
  it("passes soft cite substring checks", () => {
    const failures = matchCite(
      {
        title: "Oceans Hit Record Heat",
        author_cite: "Santos, M.",
        date: "2024-03-05",
        source: "Example Times",
        cite: "Santos, M. (2024). Oceans Hit Record Heat. Example Times.",
      },
      {
        titleIncludes: ["Oceans"],
        authorIncludes: ["Santos"],
        dateIncludes: ["2024"],
        sourceIncludes: ["Example"],
        citeIncludes: ["Oceans"],
      },
    );
    expect(failures).toEqual([]);
  });

  it("reports missing cite substrings", () => {
    const failures = matchCite(
      { title: "Other" },
      { titleIncludes: ["Oceans"] },
    );
    expect(failures[0]?.field).toBe("title");
  });

  it("checks content contains / notContains / minWordCount", () => {
    const ok = matchContent(
      { html: "<p>Sea surface temperatures reached a new high</p>", word_count: 8 },
      {
        contains: ["Sea surface"],
        notContains: ["FOOTER_NOISE"],
        minWordCount: 5,
      },
    );
    expect(ok).toEqual([]);

    const bad = matchContent(
      { html: "<p>short</p>", word_count: 1 },
      { minWordCount: 10, notContains: ["short"] },
    );
    expect(bad.map((f) => f.field).sort()).toEqual([
      "content.minWordCount",
      "content.notContains",
    ]);
  });

  it("checks cite-search hit expectations", () => {
    const failures = matchCiteSearch(
      [{ title: "Attention Is All You Need", url: "https://arxiv.org/abs/1706.03762" }],
      {
        query: "Attention",
        mockResults: [],
        resultUrlIncludes: ["arxiv.org"],
        resultTitleIncludes: ["Attention"],
        minResults: 1,
      },
    );
    expect(failures).toEqual([]);
  });
});

describe("ACE-BENCH catalog helpers", () => {
  it("lists ~50 fixtures across kinds", () => {
    const all = listFixtures();
    expect(all.length).toBe(50);
    expect(countByKind()).toEqual({
      web: 20,
      pdf: 10,
      youtube: 10,
      "cite-search": 10,
    });
  });

  it("filters by kind and id", () => {
    expect(listFixtures({ kind: "pdf" })).toHaveLength(10);
    expect(listFixtures({ ids: ["web-ocean-heat"] })[0]?.title).toContain("Oceans");
  });
});
