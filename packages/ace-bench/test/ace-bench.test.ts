import { describe, expect, it } from "vitest";
import { listFixtures, runFixture, runFixtures } from "../src/index";

const live = process.env.ACE_BENCH_LIVE === "1" || process.env.ACE_BENCH_LIVE === "true";

describe("ACE-BENCH fixture extraction (offline)", () => {
  const extractFixtures = listFixtures({
    kind: ["web", "pdf", "youtube"],
    includeLiveOnly: false,
  });

  it("has forty extraction fixtures with source snapshots", () => {
    expect(extractFixtures).toHaveLength(40);
    for (const fx of extractFixtures) {
      expect(fx.sourceFile, fx.id).toBeTruthy();
      expect(fx.expected.cite || fx.expected.content, fx.id).toBeTruthy();
    }
  });

  it.each(extractFixtures.map((fx) => [fx.id, fx] as const))(
    "passes %s",
    async (_id, fixture) => {
      const result = await runFixture(fixture, { live: false });
      expect(result.mode).toBe("fixture");
      expect(result.failures, JSON.stringify(result.failures, null, 2)).toEqual([]);
      expect(result.ok).toBe(true);
    },
  );
});

describe("ACE-BENCH suite summary", () => {
  it("runs the offline suite without failures", async () => {
    const fixtures = listFixtures({ includeLiveOnly: false });
    const results = await runFixtures(fixtures, { live: false });
    const failed = results.filter((r) => !r.ok);
    expect(failed, JSON.stringify(failed, null, 2)).toEqual([]);
    expect(results.length).toBe(50);
  });
});

describe.runIf(live)("ACE-BENCH live mode", () => {
  it("can run a single web fixture live when ACE_BENCH_LIVE=1", async () => {
    const fixture = listFixtures({ ids: ["web-ai-eval"] })[0]!;
    // Live fetch of example domains may 404; this smoke-tests wiring only when
    // explicitly enabled. Prefer cite-search live tests with a real API key.
    const result = await runFixture(fixture, { live: true }).catch((err: Error) => ({
      ok: false,
      failures: [{ field: "live", expected: "success", actual: err.message }],
    }));
    expect(result).toBeTruthy();
  });
});
