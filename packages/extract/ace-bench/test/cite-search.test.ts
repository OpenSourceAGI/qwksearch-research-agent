import { describe, expect, it, vi } from "vitest";
import {
  listFixtures,
  runFixture,
  searchCitesFromFixture,
  isLiveMode,
} from "../src/index";

describe("ACE-BENCH cite-search (fixture-backed)", () => {
  const fixtures = listFixtures({ kind: "cite-search" });

  it("ships ten cite-search fixtures with mock hits", () => {
    expect(fixtures).toHaveLength(10);
    for (const fx of fixtures) {
      expect(fx.expected.citeSearch?.query).toBeTruthy();
      expect(fx.expected.citeSearch?.mockResults.length).toBeGreaterThan(0);
    }
  });

  it.each(fixtures.map((fx) => [fx.id, fx] as const))(
    "resolves %s from mocks",
    async (_id, fixture) => {
      const hits = searchCitesFromFixture(fixture);
      expect(hits.length).toBeGreaterThan(0);
      const result = await runFixture(fixture, { live: false });
      expect(result.ok).toBe(true);
      expect(result.searchHits?.length).toBeGreaterThan(0);
    },
  );

  it("accepts an injected live search client", async () => {
    const fixture = fixtures[0]!;
    const searchCites = vi.fn(async () => [
      {
        title: fixture.expected.citeSearch!.resultTitleIncludes![0] + " live hit",
        url: `https://example.com/${fixture.expected.citeSearch!.resultUrlIncludes![0]}`,
      },
    ]);
    const result = await runFixture(fixture, { live: true, searchCites });
    expect(searchCites).toHaveBeenCalledOnce();
    expect(result.mode).toBe("live");
    expect(result.ok).toBe(true);
  });
});

describe("live mode flag", () => {
  it("defaults to fixture mode", () => {
    const prev = process.env.ACE_BENCH_LIVE;
    delete process.env.ACE_BENCH_LIVE;
    expect(isLiveMode()).toBe(false);
    expect(isLiveMode(true)).toBe(true);
    if (prev === undefined) delete process.env.ACE_BENCH_LIVE;
    else process.env.ACE_BENCH_LIVE = prev;
  });
});

const live = process.env.ACE_BENCH_LIVE === "1" || process.env.ACE_BENCH_LIVE === "true";

describe.runIf(live)("ACE-BENCH cite-search live API", () => {
  it("calls QwkSearch agentSearch for cite-search-attention", async () => {
    const fixture = listFixtures({ ids: ["cite-search-attention"] })[0]!;
    const result = await runFixture(fixture, { live: true });
    expect(result.mode).toBe("live");
    // Soft assertion: live rankings vary; require at least one hit when the API is up.
    expect((result.searchHits || []).length).toBeGreaterThan(0);
  }, 120_000);
});
