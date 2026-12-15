import { describe, expect, it } from "vitest";
import { isValidSlug, slugify } from "../slug";

describe("slugify", () => {
  it("lowercases and kebab-cases titles", () => {
    expect(slugify("Hello World Post")).toBe("hello-world-post");
  });

  it("strips punctuation and collapses hyphens", () => {
    expect(slugify("  What's new — QwkSearch?  ")).toBe("what-s-new-qwksearch");
  });

  it("falls back when empty", () => {
    expect(slugify("!!!")).toBe("post");
  });
});

describe("isValidSlug", () => {
  it("accepts kebab-case", () => {
    expect(isValidSlug("hello-world")).toBe(true);
  });

  it("rejects uppercase and spaces", () => {
    expect(isValidSlug("Hello World")).toBe(false);
    expect(isValidSlug("-leading")).toBe(false);
  });
});
