/**
 * @fileoverview Unit tests for config accessors used by search tooling.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const getConfigMock = vi.fn();

vi.mock("../src/config/index", () => ({
  configManager: {
    getConfig: (...args: unknown[]) => getConfigMock(...args),
  },
}));

import {
  getConfiguredModelProviderById,
  getConfiguredModelProviders,
  getOctenApiKey,
  getSearxngURL,
  getSourceScrapeCount,
  getSourceScrapeTimeout,
  getTavilyApiKey,
} from "../src/config/mcp-server-registry";

beforeEach(() => {
  getConfigMock.mockReset();
});

describe("mcp-server-registry accessors", () => {
  it("lists and looks up model providers", () => {
    const providers = [
      { id: "a", name: "A" },
      { id: "b", name: "B" },
    ];
    getConfigMock.mockReturnValue(providers);

    expect(getConfiguredModelProviders()).toEqual(providers);
    expect(getConfiguredModelProviderById("b")).toEqual(providers[1]);
    expect(getConfiguredModelProviderById("missing")).toBeUndefined();
    expect(getConfigMock).toHaveBeenCalledWith("modelProviders", []);
  });

  it("reads search settings with numeric defaults", () => {
    getConfigMock.mockImplementation((key: string, fallback: unknown) => {
      const values: Record<string, string> = {
        "search.searxngURL": "https://searx.example",
        "search.tavilyApiKey": "tvly",
        "search.octenApiKey": "octen",
        "search.sourceScrapeCount": "7",
        "search.sourceScrapeTimeout": "not-a-number",
      };
      return values[key] ?? fallback;
    });

    expect(getSearxngURL()).toBe("https://searx.example");
    expect(getTavilyApiKey()).toBe("tvly");
    expect(getOctenApiKey()).toBe("octen");
    expect(getSourceScrapeCount()).toBe(7);
    expect(getSourceScrapeTimeout()).toBe(5);
  });
});
