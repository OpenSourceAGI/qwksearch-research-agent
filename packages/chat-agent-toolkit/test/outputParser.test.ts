/**
 * @fileoverview Unit tests for XML-tagged LLM output parsers.
 */
import { describe, expect, it } from "vitest";
import {
  LineListOutputParser,
  LineOutputParser,
} from "../src/utils/outputParser";

describe("LineListOutputParser", () => {
  it("returns an empty list when tags are missing", async () => {
    const parser = new LineListOutputParser();
    expect(await parser.parse("no tags here")).toEqual([]);
  });

  it("extracts list lines and strips markers for a custom key", async () => {
    const parser = new LineListOutputParser({ key: "links" });
    const text = `
prefix
<links>
- https://a.example
* https://b.example
1. https://c.example
</links>
suffix
`;
    expect(await parser.parse(text)).toEqual([
      "https://a.example",
      "https://b.example",
      "https://c.example",
    ]);
  });

  it("ignores blank lines inside the tagged block", async () => {
    const parser = new LineListOutputParser({ key: "questions" });
    expect(
      await parser.parse("<questions>\n\nWhat is X?\n\nWhy Y?\n</questions>"),
    ).toEqual(["What is X?", "Why Y?"]);
  });
});

describe("LineOutputParser", () => {
  it("returns undefined when tags are missing", async () => {
    const parser = new LineOutputParser();
    expect(await parser.parse("nothing")).toBeUndefined();
  });

  it("returns the trimmed inner text for a custom key", async () => {
    const parser = new LineOutputParser({ key: "question" });
    expect(
      await parser.parse("<question>\n- What is photosynthesis?\n</question>"),
    ).toBe("What is photosynthesis?");
  });
});
