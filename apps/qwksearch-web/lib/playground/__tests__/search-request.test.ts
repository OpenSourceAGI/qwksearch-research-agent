import { describe, it, expect } from "vitest";
import {
  DEFAULT_FORM,
  buildEffectiveQuery,
  buildMachineDocument,
  buildSearchRequestBody,
  formatMachineSource,
  modeToSearchParams,
  playgroundBodyToAgentParams,
  surfaceToCategory,
  categoryToSurface,
  type PlaygroundSearchForm,
} from "../search-request";

function form(partial: Partial<PlaygroundSearchForm> = {}): PlaygroundSearchForm {
  return { ...DEFAULT_FORM, ...partial };
}

describe("surfaceToCategory / categoryToSurface", () => {
  it("maps each surface to a SearXNG category", () => {
    expect(surfaceToCategory("web")).toBe("general");
    expect(surfaceToCategory("images")).toBe("images");
    expect(surfaceToCategory("news")).toBe("news");
    expect(surfaceToCategory("academic")).toBe("science");
  });

  it("round-trips category → surface", () => {
    expect(categoryToSurface("general")).toBe("web");
    expect(categoryToSurface("images")).toBe("images");
    expect(categoryToSurface("unknown")).toBe("web");
  });
});

describe("modeToSearchParams", () => {
  it("maps fast and balanced to private-first searxng", () => {
    expect(modeToSearchParams("fast")).toEqual({
      publicInstances: false,
      pageBoost: 0,
    });
    expect(modeToSearchParams("balanced")).toEqual({
      publicInstances: false,
      pageBoost: 0,
    });
  });

  it("maps deep to publicInstances fan-out", () => {
    expect(modeToSearchParams("deep")).toEqual({
      publicInstances: true,
      pageBoost: 0,
    });
  });
});

describe("buildEffectiveQuery", () => {
  it("joins primary query, extra queries, and site: domains", () => {
    expect(
      buildEffectiveQuery(
        form({
          query: "AI chips",
          searchQueries: ["semiconductor funding"],
          domains: ["techcrunch.com", "https://bloomberg.com/markets"],
        }),
      ),
    ).toBe(
      "AI chips semiconductor funding site:techcrunch.com site:bloomberg.com",
    );
  });

  it("falls back to objective when query is empty", () => {
    expect(
      buildEffectiveQuery(form({ query: "", objective: "Find chip funding" })),
    ).toBe("Find chip funding");
  });
});

describe("buildSearchRequestBody", () => {
  it("builds the playground POST body with category from surface", () => {
    const body = buildSearchRequestBody(
      form({
        query: "coding benchmarks",
        surface: "news",
        mode: "balanced",
        recency: "week",
        domains: ["arxiv.org"],
      }),
    );
    expect(body).toMatchObject({
      query: "coding benchmarks",
      category: "news",
      mode: "balanced",
      recency: "week",
      domains: ["arxiv.org"],
    });
  });

  it("omits empty recency and domains from the body", () => {
    const body = buildSearchRequestBody(form({ query: "x" }));
    expect(body.recency).toBeUndefined();
    expect(body.domains).toBeUndefined();
  });
});

describe("buildMachineDocument", () => {
  it("hides default fields unless showDefaults is true", () => {
    const compact = buildMachineDocument(form({ query: "hello", mode: "fast" }));
    expect(compact.body).toEqual({
      query: "hello",
      category: "general",
      mode: "fast",
    });
    expect(compact.method).toBe("POST");
    expect(compact.url).toBe("/api/play/search");

    const full = buildMachineDocument(form({ query: "hello" }), {
      showDefaults: true,
    });
    expect(full.body.search_queries).toEqual([]);
    expect(full.body.objective).toBe("");
    expect(full.body.safesearch).toBe(false);
    expect(full.body.page).toBe(1);
    expect(full.body.lang).toBe("en-US");
    expect(full.body.recency).toBeNull();
    expect(full.body.domains).toEqual([]);
  });

  it("includes non-default filters in compact mode", () => {
    const doc = buildMachineDocument(
      form({
        query: "travel",
        objective: "Focus on EU advisories",
        searchQueries: ["Schengen"],
        recency: "month",
        domains: ["travel.state.gov"],
        safesearch: true,
        mode: "deep",
        surface: "news",
      }),
    );
    expect(doc.body).toEqual({
      query: "travel",
      search_queries: ["Schengen"],
      objective: "Focus on EU advisories",
      category: "news",
      mode: "deep",
      recency: "month",
      domains: ["travel.state.gov"],
      safesearch: true,
    });
  });
});

describe("formatMachineSource", () => {
  it("formats method line + pretty JSON", () => {
    const src = formatMachineSource({
      method: "POST",
      url: "/api/play/search",
      body: { query: "x", mode: "fast", category: "general" },
    });
    expect(src.startsWith("POST /api/play/search\n")).toBe(true);
    expect(src).toContain('"query": "x"');
  });
});

describe("playgroundBodyToAgentParams", () => {
  it("maps body to agent search query params including deep mode", () => {
    const params = playgroundBodyToAgentParams({
      query: "AI chips",
      search_queries: [],
      objective: "",
      category: "general",
      mode: "deep",
      domains: ["reuters.com"],
      safesearch: false,
      page: 1,
      lang: "en-US",
    });
    expect(params.get("q")).toBe("AI chips site:reuters.com");
    expect(params.get("cat")).toBe("general");
    expect(params.get("publicInstances")).toBe("true");
    expect(params.get("page")).toBe("1");
  });

  it("maps academic category to science", () => {
    const params = playgroundBodyToAgentParams({
      query: "attention is all you need",
      search_queries: [],
      objective: "",
      category: "science",
      mode: "fast",
      safesearch: true,
      page: 2,
      lang: "en-GB",
      recency: "year",
    });
    expect(params.get("cat")).toBe("science");
    expect(params.get("safesearch")).toBe("true");
    expect(params.get("page")).toBe("2");
    expect(params.get("lang")).toBe("en-GB");
    expect(params.get("recency")).toBe("year");
    expect(params.get("publicInstances")).toBeNull();
  });
});
