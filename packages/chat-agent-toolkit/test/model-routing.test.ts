/**
 * @fileoverview Unit tests for createModelRouter selection strategies.
 */
import { describe, expect, it } from "vitest";
import { createModelRouter } from "../src/mastra/model-routing";

const providers = [
  {
    id: "cheap",
    model: "cheap-model",
    costPer1kTokens: 0.001,
    avgLatencyMs: 800,
    capabilities: ["text"],
  },
  {
    id: "fast",
    model: "fast-model",
    costPer1kTokens: 0.01,
    avgLatencyMs: 100,
    capabilities: ["text", "vision"],
  },
  {
    id: "capable",
    model: "capable-model",
    costPer1kTokens: 0.02,
    avgLatencyMs: 400,
    capabilities: ["text", "vision", "tools"],
  },
];

describe("createModelRouter.select", () => {
  it("picks the cheapest provider for the cost strategy", () => {
    const router = createModelRouter({ providers, strategy: "cost" });
    expect(router.select()).toBe("cheap-model");
  });

  it("picks the lowest latency provider for the latency strategy", () => {
    const router = createModelRouter({ providers, strategy: "latency" });
    expect(router.select()).toBe("fast-model");
  });

  it("prefers the provider with the most capabilities", () => {
    const router = createModelRouter({ providers, strategy: "capability" });
    expect(router.select()).toBe("capable-model");
  });

  it("rotates providers for round-robin", () => {
    const router = createModelRouter({ providers, strategy: "round-robin" });
    expect(router.select()).toBe("cheap-model");
    expect(router.select()).toBe("fast-model");
    expect(router.select()).toBe("capable-model");
    expect(router.select()).toBe("cheap-model");
  });

  it("filters by capabilities, cost, and latency", () => {
    const router = createModelRouter({ providers, strategy: "cost" });
    expect(router.select({ capabilities: ["vision"] })).toBe("fast-model");
    expect(router.select({ maxCost: 0.001 })).toBe("cheap-model");
    expect(router.select({ maxLatency: 150 })).toBe("fast-model");
  });

  it("falls back when filters remove every candidate", () => {
    const router = createModelRouter({
      providers,
      strategy: "cost",
      fallbackProviderId: "capable",
    });
    expect(router.select({ capabilities: ["audio"] })).toBe("capable-model");
  });

  it("uses the first provider when there is no fallback match", () => {
    const router = createModelRouter({
      providers,
      strategy: "cost",
      fallbackProviderId: "missing",
    });
    expect(router.select({ capabilities: ["audio"] })).toBe("cheap-model");
  });
});
