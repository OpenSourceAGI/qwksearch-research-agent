import { describe, expect, it } from "vitest";
import { DEMO_PAPER_SLUG, getDemoPaperPost } from "../demo-paper-post";
import { isPaperPost, PAPER_TAGS } from "../is-paper-post";
import {
  formatBenchmarkMarkdownTable,
  getPaperExtras,
} from "../paper-extras";

describe("isPaperPost", () => {
  it("detects paper and paper-release tags", () => {
    expect(isPaperPost({ tags: ["paper"] })).toBe(true);
    expect(isPaperPost({ tags: ["paper-release", "research"] })).toBe(true);
    expect(isPaperPost({ tags: ["product"] })).toBe(false);
    expect(isPaperPost({ tags: null })).toBe(false);
  });

  it("is case-insensitive", () => {
    expect(isPaperPost({ tags: ["Paper"] })).toBe(true);
  });

  it("exports the canonical tag list", () => {
    expect(PAPER_TAGS).toContain("paper");
  });
});

describe("paper extras", () => {
  it("returns CiteComp extras for the seeded slug", () => {
    const extras = getPaperExtras(DEMO_PAPER_SLUG);
    expect(extras).not.toBeNull();
    expect(extras?.benchmark.points.length).toBeGreaterThan(3);
    expect(extras?.code?.language).toBe("typescript");
    expect(extras?.methodology.length).toBeGreaterThan(0);
  });

  it("returns null for unknown slugs", () => {
    expect(getPaperExtras("some-other-post")).toBeNull();
  });

  it("formats a markdown table for machine mode", () => {
    const extras = getPaperExtras(DEMO_PAPER_SLUG);
    expect(extras).not.toBeNull();
    const table = formatBenchmarkMarkdownTable(extras!.benchmark);
    expect(table).toContain("| Series | Model | Cost (CPM) | Accuracy (%) |");
    expect(table).toContain("Qwk Deep");
  });
});

describe("demo paper post fallback", () => {
  it("returns a paper-tagged published post for the demo slug", () => {
    const post = getDemoPaperPost(DEMO_PAPER_SLUG);
    expect(post).not.toBeNull();
    expect(isPaperPost(post!)).toBe(true);
    expect(post!.status).toBe("published");
  });

  it("returns null for other slugs", () => {
    expect(getDemoPaperPost("cite-once-write-everywhere")).toBeNull();
  });
});
