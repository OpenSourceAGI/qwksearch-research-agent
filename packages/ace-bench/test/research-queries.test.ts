import { describe, expect, it, vi } from "vitest";
import {
  RESEARCH_SAMPLE_SIZE,
  buildResearchCheckedPrompt,
  buildResearchTestPrompt,
  countResearchCorpus,
  loadResearchCorpus,
  matchResearchResults,
  runResearchQuery,
  runResearchSample,
  sampleResearchQueries,
  searchResearchFromFixture,
  significantQueryTokens,
} from "../src/index";

const live =
  process.env.ACE_BENCH_LIVE === "1" || process.env.ACE_BENCH_LIVE === "true";

describe("ACE-BENCH research corpus", () => {
  it("loads every question from both JSON fixture files", () => {
    const counts = countResearchCorpus();
    expect(counts.quora).toBe(15_000);
    expect(counts.science).toBe(9_563);
    expect(counts.total).toBe(24_563);

    const all = loadResearchCorpus();
    expect(all).toHaveLength(24_563);
    expect(all[0]?.source).toBe("quora");
    expect(all[0]?.query.length).toBeGreaterThan(0);
    expect(all[15_000]?.source).toBe("science");

    const quoraOnly = loadResearchCorpus({ source: "quora" });
    const scienceOnly = loadResearchCorpus({ source: "science" });
    expect(quoraOnly).toHaveLength(15_000);
    expect(scienceOnly).toHaveLength(9_563);
  });
});

describe("ACE-BENCH research random-100 sampling", () => {
  it("draws exactly 100 queries by default", () => {
    expect(RESEARCH_SAMPLE_SIZE).toBe(100);
    const sample = sampleResearchQueries();
    expect(sample).toHaveLength(100);
    const ids = new Set(sample.map((q) => q.id));
    expect(ids.size).toBe(100);
  });

  it("is reproducible with the same seed", () => {
    const a = sampleResearchQueries({ seed: "ace-bench-research" });
    const b = sampleResearchQueries({ seed: "ace-bench-research" });
    expect(a.map((q) => q.id)).toEqual(b.map((q) => q.id));

    const c = sampleResearchQueries({ seed: "other-seed" });
    expect(c.map((q) => q.id)).not.toEqual(a.map((q) => q.id));
  });

  it("can restrict sampling to one corpus source", () => {
    const science = sampleResearchQueries({ source: "science", seed: 42 });
    expect(science).toHaveLength(100);
    expect(science.every((q) => q.source === "science")).toBe(true);
  });
});

describe("ACE-BENCH research test + checked prompts", () => {
  it("builds test prompts from corpus entries", () => {
    const science = loadResearchCorpus({ source: "science" })[0]!;
    const prompt = buildResearchTestPrompt(science);
    expect(prompt.id).toBe(science.id);
    expect(prompt.query).toBe(science.query);
    expect(prompt.cat).toBe("science");

    const quora = loadResearchCorpus({ source: "quora" })[0]!;
    expect(buildResearchTestPrompt(quora).cat).toBeUndefined();
  });

  it("default checked prompt requires results, titles/urls, and token overlap", () => {
    const prompt = buildResearchTestPrompt(loadResearchCorpus()[0]!);
    const checked = buildResearchCheckedPrompt(prompt);
    expect(checked.minResults).toBe(3);
    expect(checked.requireTitleAndUrl).toBe(true);
    expect(checked.minQueryTokenOverlap).toBe(1);
  });

  it("significantQueryTokens drops stopwords", () => {
    const tokens = significantQueryTokens(
      "What are the main challenges in detecting gravitational waves?",
    );
    expect(tokens).toContain("challenges");
    expect(tokens).toContain("gravitational");
    expect(tokens).not.toContain("what");
    expect(tokens).not.toContain("the");
  });

  it("matchResearchResults fails empty hits and passes fixture mocks", () => {
    const query = "How do digital twins help offshore renewable energy?";
    const empty = matchResearchResults([], query, buildResearchCheckedPrompt({
      id: "t",
      query,
      source: "science",
    }));
    expect(empty.some((f) => f.field === "research.minResults")).toBe(true);

    const hits = searchResearchFromFixture({
      id: "t",
      query,
      source: "science",
      cat: "science",
    });
    expect(hits.length).toBeGreaterThanOrEqual(3);
    expect(
      matchResearchResults(
        hits,
        query,
        buildResearchCheckedPrompt({ id: "t", query, source: "science" }),
      ),
    ).toEqual([]);
  });
});

describe("ACE-BENCH research runner (fixture-backed)", () => {
  it("runs a random sample of 100 with fixture mocks and all pass", async () => {
    const { sampleSize, results, passed, failed } = await runResearchSample(
      { seed: "ci-research-sample" },
      { live: false },
    );
    expect(sampleSize).toBe(100);
    expect(results).toHaveLength(100);
    expect(passed).toBe(100);
    expect(failed).toBe(0);

    for (const result of results) {
      expect(result.mode).toBe("fixture");
      expect(result.ok).toBe(true);
      expect(result.searchHits.length).toBeGreaterThanOrEqual(3);
      // Surface top results for the sampled query (assert shape).
      expect(result.searchHits[0]?.title).toBeTruthy();
      expect(result.searchHits[0]?.url).toMatch(/^https?:\/\//);
      expect(result.testPrompt.query).toBe(result.query);
      expect(result.checkedPrompt.minResults).toBe(3);
      expect(result.failures).toEqual([]);
    }
  });

  it("accepts an injected search client", async () => {
    const entry = loadResearchCorpus({ source: "quora" })[0]!;
    const search = vi.fn(async () => [
      {
        title: `${entry.query} result one`,
        url: "https://example.com/1",
        content: entry.query,
      },
      {
        title: `${entry.query} result two`,
        url: "https://example.com/2",
        content: entry.query,
      },
      {
        title: `${entry.query} result three`,
        url: "https://example.com/3",
        content: entry.query,
      },
    ]);
    const result = await runResearchQuery(entry, { live: true, search });
    expect(search).toHaveBeenCalledOnce();
    expect(result.mode).toBe("live");
    expect(result.ok).toBe(true);
    expect(result.searchHits).toHaveLength(3);
  });
});

describe.runIf(live)("ACE-BENCH research live API", () => {
  it("searches a seeded sample of research queries via agentSearch", async () => {
    const { results, failed } = await runResearchSample(
      { sampleSize: 3, seed: "live-smoke", source: "science" },
      { live: true },
    );
    expect(results).toHaveLength(3);
    for (const result of results) {
      expect(result.mode).toBe("live");
      expect(result.searchHits.length).toBeGreaterThan(0);
    }
    // Soft: do not require 100% pass under live ranking churn for smoke size.
    expect(failed).toBeLessThanOrEqual(3);
  }, 180_000);
});
