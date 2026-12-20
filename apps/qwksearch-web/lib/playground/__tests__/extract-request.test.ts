import { describe, expect, it } from "vitest";
import {
  DEFAULT_EXTRACT_FORM,
  buildExtractMachineDocument,
  buildExtractRequestBody,
  formatExtractMachineSource,
  isValidExtractUrl,
  playgroundExtractToArticleParams,
} from "../extract-request";

describe("buildExtractRequestBody", () => {
  it("trims url and omits empty objective", () => {
    const body = buildExtractRequestBody({
      ...DEFAULT_EXTRACT_FORM,
      url: "  https://example.com/a  ",
      objective: "  ",
      mode: "balanced",
    });
    expect(body).toEqual({
      url: "https://example.com/a",
      mode: "balanced",
    });
  });

  it("keeps objective when set", () => {
    const body = buildExtractRequestBody({
      ...DEFAULT_EXTRACT_FORM,
      url: "https://example.com",
      objective: "key claims",
      mode: "full",
    });
    expect(body.objective).toBe("key claims");
    expect(body.mode).toBe("full");
  });
});

describe("buildExtractMachineDocument", () => {
  it("omits defaults unless showDefaults", () => {
    const compact = buildExtractMachineDocument({
      ...DEFAULT_EXTRACT_FORM,
      url: "https://example.com",
    });
    expect(compact.url).toBe("/api/play/extract");
    expect(compact.method).toBe("POST");
    expect(compact.body).toEqual({ url: "https://example.com" });

    const full = buildExtractMachineDocument(
      { ...DEFAULT_EXTRACT_FORM, url: "https://example.com" },
      { showDefaults: true },
    );
    expect(full.body).toEqual({
      url: "https://example.com",
      objective: "",
      mode: "balanced",
    });
  });

  it("formats Machine source", () => {
    const src = formatExtractMachineSource(
      buildExtractMachineDocument({
        ...DEFAULT_EXTRACT_FORM,
        url: "https://example.com",
        mode: "full",
      }),
    );
    expect(src.startsWith("POST /api/play/extract\n")).toBe(true);
    expect(src).toContain('"mode": "full"');
  });
});

describe("playgroundExtractToArticleParams", () => {
  it("maps url to query params", () => {
    const params = playgroundExtractToArticleParams({
      url: "https://example.com/x",
      mode: "balanced",
    });
    expect(params.get("url")).toBe("https://example.com/x");
  });
});

describe("isValidExtractUrl", () => {
  it("accepts http(s) urls", () => {
    expect(isValidExtractUrl("https://example.com")).toBe(true);
    expect(isValidExtractUrl("http://example.com/path")).toBe(true);
  });

  it("rejects junk", () => {
    expect(isValidExtractUrl("")).toBe(false);
    expect(isValidExtractUrl("not a url")).toBe(false);
    expect(isValidExtractUrl("ftp://example.com")).toBe(false);
  });
});
