import { describe, expect, it } from "vitest";
import { normalizeTags, validateBlogInput } from "../posts";

describe("validateBlogInput", () => {
  it("requires a title for create", () => {
    const result = validateBlogInput({ title: "  " });
    expect(result.ok).toBe(false);
  });

  it("slugifies from title when slug omitted", () => {
    const result = validateBlogInput({ title: "Launch Notes" });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.slug).toBe("launch-notes");
  });

  it("accepts partial updates without title", () => {
    const result = validateBlogInput({ status: "published" }, { partial: true });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.status).toBe("published");
  });

  it("rejects bad cover URLs", () => {
    const result = validateBlogInput({
      title: "Ok",
      coverImageUrl: "javascript:alert(1)",
    });
    expect(result.ok).toBe(false);
  });

  it("allows relative and https covers", () => {
    expect(
      validateBlogInput({ title: "Ok", coverImageUrl: "/covers/a.png" }).ok,
    ).toBe(true);
    expect(
      validateBlogInput({ title: "Ok", coverImageUrl: "https://cdn.example/a.png" }).ok,
    ).toBe(true);
  });

  it("normalizes tags on create", () => {
    const result = validateBlogInput({
      title: "Tagged",
      tags: ["Product", "research agents", "Product"],
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.tags).toEqual(["product", "research-agents"]);
  });
});

describe("normalizeTags", () => {
  it("parses comma-separated strings", () => {
    expect(normalizeTags("Alpha, beta")).toEqual(["alpha", "beta"]);
  });
});
