/**
 * @fileoverview Unit tests for free-model and provider display helpers.
 */
import { describe, expect, it } from "vitest";
import {
  FREE_MODELS,
  FREE_TIER_PROVIDERS,
  getModelDisplayName,
  getProviderInfo,
  getRecommendedFreeProviders,
  hasFreeTier,
  isModelFree,
} from "../src/config/model-utils";

describe("isModelFree / hasFreeTier", () => {
  it("recognizes known free model ids", () => {
    expect(isModelFree("llama-3.3-70b-versatile")).toBe(true);
    expect(isModelFree("gpt-4o")).toBe(false);
    expect(FREE_MODELS.size).toBeGreaterThan(10);
  });

  it("recognizes free-tier providers case-insensitively", () => {
    expect(hasFreeTier("OpenRouter")).toBe(true);
    expect(hasFreeTier("anthropic")).toBe(false);
    expect(FREE_TIER_PROVIDERS.has("groq")).toBe(true);
  });
});

describe("getModelDisplayName", () => {
  it("appends (Free) for free models and leaves paid names alone", () => {
    expect(getModelDisplayName("Llama 3.3 70B", "llama-3.3-70b-versatile")).toBe(
      "Llama 3.3 70B (Free)",
    );
    expect(getModelDisplayName("GPT-4o", "gpt-4o")).toBe("GPT-4o");
  });

  it("does not duplicate an existing (Free) suffix", () => {
    expect(
      getModelDisplayName("Llama (Free)", "llama-3.3-70b-versatile"),
    ).toBe("Llama (Free)");
  });
});

describe("getProviderInfo", () => {
  it("returns known provider metadata", () => {
    expect(getProviderInfo("openrouter")).toMatchObject({
      name: "OpenRouter",
      hasFreeTier: true,
      signupUrl: "https://openrouter.ai",
    });
    expect(getProviderInfo("openai").hasFreeTier).toBe(false);
  });

  it("falls back for unknown providers", () => {
    expect(getProviderInfo("custom-llm")).toEqual({
      name: "custom-llm",
      hasFreeTier: false,
      signupUrl: "",
      docsUrl: "",
    });
  });
});

describe("getRecommendedFreeProviders", () => {
  it("returns the starter free-provider list", () => {
    const list = getRecommendedFreeProviders();
    expect(list.map((p) => p.type)).toEqual(["openrouter", "groq", "nvidia"]);
    for (const entry of list) {
      expect(entry.signupUrl).toMatch(/^https:\/\//);
      expect(entry.reason.length).toBeGreaterThan(0);
    }
  });
});
