/**
 * @fileoverview Unit tests for guest-safe model filtering helpers.
 */
import { describe, expect, it } from "vitest";
import {
  GUEST_SAFE_MODELS,
  filterModelsForGuests,
  getGuestSafeProviders,
} from "../src/config/language-models-database";

describe("filterModelsForGuests", () => {
  it("keeps only models marked free", () => {
    expect(
      filterModelsForGuests([
        { id: "a", free: true },
        { id: "b", free: false },
        { id: "c" },
      ]),
    ).toEqual([{ id: "a", free: true }]);
  });
});

describe("getGuestSafeProviders", () => {
  it("returns only whitelist models and drops empty providers", () => {
    const providers = getGuestSafeProviders();
    expect(providers.length).toBeGreaterThan(0);

    for (const provider of providers) {
      const allowed =
        GUEST_SAFE_MODELS[
          provider.provider.toLowerCase() as keyof typeof GUEST_SAFE_MODELS
        ] ?? [];
      expect(provider.models.length).toBeGreaterThan(0);
      for (const model of provider.models) {
        expect(allowed).toContain(model.id);
      }
    }
  });

  it("includes openrouter free whitelist entries when present", () => {
    const openrouter = getGuestSafeProviders().find(
      (p) => p.provider.toLowerCase() === "openrouter",
    );
    if (!openrouter) return;
    expect(
      openrouter.models.some((m: { id: string }) => m.id === "openrouter/free"),
    ).toBe(true);
  });
});
