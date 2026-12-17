/**
 * Playground search request builder + mode/category mapping for the
 * Parallel-style `/play/search` UI. Pure helpers so the Machine JSON pane and
 * the `/api/play/search` route stay in sync.
 */

export type SearchSurface = "web" | "images" | "news" | "academic";

export type SearchMode = "fast" | "balanced" | "deep";

export type RecencyFilter = "day" | "week" | "month" | "year" | null;

export interface PlaygroundSearchForm {
  /** Primary objective / free-text description of the search. */
  query: string;
  /** Optional extra keyword queries (Parallel-style search_queries). */
  searchQueries: string[];
  /** Optional natural-language instructions (Parallel-style objective). */
  objective: string;
  surface: SearchSurface;
  mode: SearchMode;
  /** Mapped to SearXNG `time_range`. */
  recency: RecencyFilter;
  /** Domain allow-list; appended as site: filters when calling search. */
  domains: string[];
  safesearch: boolean;
  page: number;
  lang: string;
}

export interface PlaygroundSearchRequestBody {
  query: string;
  search_queries: string[];
  objective: string;
  category: string;
  mode: SearchMode;
  recency?: RecencyFilter;
  domains?: string[];
  safesearch: boolean;
  page: number;
  lang: string;
  engines?: string[];
}

export interface ModeDefinition {
  id: SearchMode;
  label: string;
  description: string;
}

export const SEARCH_SURFACES: {
  id: SearchSurface;
  label: string;
  category: string;
}[] = [
  { id: "web", label: "Web", category: "general" },
  { id: "images", label: "Images", category: "images" },
  { id: "news", label: "News", category: "news" },
  { id: "academic", label: "Academic", category: "science" },
];

export const SEARCH_MODES: ModeDefinition[] = [
  {
    id: "fast",
    label: "Fast",
    description: "Single-page meta-search with default engines",
  },
  {
    id: "balanced",
    label: "Balanced",
    description: "Default depth; good mix of coverage and latency",
  },
  {
    id: "deep",
    label: "Deep",
    description: "Broader engine fan-out for thorough results",
  },
];

export const DEFAULT_FORM: PlaygroundSearchForm = {
  query: "",
  searchQueries: [],
  objective: "",
  surface: "web",
  mode: "fast",
  recency: null,
  domains: [],
  safesearch: false,
  page: 1,
  lang: "en-US",
};

/** Defaults omitted from Machine JSON unless "Show defaults" is on. */
export const REQUEST_DEFAULTS: Partial<PlaygroundSearchRequestBody> = {
  search_queries: [],
  objective: "",
  safesearch: false,
  page: 1,
  lang: "en-US",
  recency: null,
  domains: [],
};

export function surfaceToCategory(surface: SearchSurface): string {
  return (
    SEARCH_SURFACES.find((s) => s.id === surface)?.category ?? "general"
  );
}

export function categoryToSurface(category: string): SearchSurface {
  const match = SEARCH_SURFACES.find((s) => s.category === category);
  return match?.id ?? "web";
}

/**
 * Mode → engine hints for the SearXNG / agent search path.
 * Deep prefers a wider public fan-out; fast stays private-first.
 */
export function modeToSearchParams(mode: SearchMode): {
  publicInstances: boolean;
  pageBoost: number;
} {
  switch (mode) {
    case "fast":
      return { publicInstances: false, pageBoost: 0 };
    case "balanced":
      return { publicInstances: false, pageBoost: 0 };
    case "deep":
      return { publicInstances: true, pageBoost: 0 };
    default:
      return { publicInstances: false, pageBoost: 0 };
  }
}

export function buildEffectiveQuery(form: PlaygroundSearchForm): string {
  const parts: string[] = [];
  const primary = form.query.trim();
  if (primary) parts.push(primary);

  for (const q of form.searchQueries) {
    const t = q.trim();
    if (t && t !== primary) parts.push(t);
  }

  let combined = parts.join(" ");
  if (!combined && form.objective.trim()) {
    combined = form.objective.trim();
  }

  for (const domain of form.domains) {
    const d = domain.trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    if (d) combined = `${combined} site:${d}`.trim();
  }

  return combined.trim();
}

export function buildSearchRequestBody(
  form: PlaygroundSearchForm,
): PlaygroundSearchRequestBody {
  const body: PlaygroundSearchRequestBody = {
    query: form.query.trim(),
    search_queries: form.searchQueries.map((q) => q.trim()).filter(Boolean),
    objective: form.objective.trim(),
    category: surfaceToCategory(form.surface),
    mode: form.mode,
    safesearch: form.safesearch,
    page: form.page > 0 ? form.page : 1,
    lang: form.lang || "en-US",
  };

  if (form.recency) body.recency = form.recency;
  if (form.domains.length) {
    body.domains = form.domains.map((d) => d.trim()).filter(Boolean);
  }

  return body;
}

/**
 * Build the Machine-pane document. When `showDefaults` is false, omit fields
 * that match REQUEST_DEFAULTS (and empty optional filters).
 */
export function buildMachineDocument(
  form: PlaygroundSearchForm,
  options: { showDefaults?: boolean; endpoint?: string } = {},
): { method: string; url: string; body: Record<string, unknown> } {
  const endpoint = options.endpoint ?? "/api/play/search";
  const full = buildSearchRequestBody(form);
  const body: Record<string, unknown> = {};

  if (options.showDefaults) {
    body.query = full.query;
    body.search_queries = full.search_queries;
    body.objective = full.objective;
    body.category = full.category;
    body.mode = full.mode;
    body.recency = full.recency ?? null;
    body.domains = full.domains ?? [];
    body.safesearch = full.safesearch;
    body.page = full.page;
    body.lang = full.lang;
  } else {
    body.query = full.query;
    if (full.search_queries.length) body.search_queries = full.search_queries;
    if (full.objective) body.objective = full.objective;
    body.category = full.category;
    body.mode = full.mode;
    if (full.recency) body.recency = full.recency;
    if (full.domains?.length) body.domains = full.domains;
    if (full.safesearch) body.safesearch = full.safesearch;
    if (full.page !== 1) body.page = full.page;
    if (full.lang !== "en-US") body.lang = full.lang;
  }

  return { method: "POST", url: endpoint, body };
}

export function formatMachineSource(
  doc: { method: string; url: string; body: Record<string, unknown> },
): string {
  const json = JSON.stringify(doc.body, null, 2);
  return `${doc.method} ${doc.url}\n${json}`;
}

/** Map playground POST body → `/api/agent/search` query params (+ effective q). */
export function playgroundBodyToAgentParams(
  body: PlaygroundSearchRequestBody,
): URLSearchParams {
  const form: PlaygroundSearchForm = {
    query: body.query ?? "",
    searchQueries: body.search_queries ?? [],
    objective: body.objective ?? "",
    surface: categoryToSurface(body.category ?? "general"),
    mode: body.mode ?? "fast",
    recency: body.recency ?? null,
    domains: body.domains ?? [],
    safesearch: Boolean(body.safesearch),
    page: body.page ?? 1,
    lang: body.lang ?? "en-US",
  };

  const q = buildEffectiveQuery(form);
  const modeParams = modeToSearchParams(form.mode);
  const params = new URLSearchParams();
  params.set("q", q);
  params.set("cat", form.surface === "academic" ? "science" : surfaceToCategory(form.surface));
  params.set("page", String(form.page + modeParams.pageBoost));
  params.set("lang", form.lang);
  params.set("safesearch", String(form.safesearch));
  if (form.recency) params.set("recency", form.recency);
  if (modeParams.publicInstances) params.set("publicInstances", "true");
  return params;
}

export const TRY_TEMPLATES = [
  {
    label: "Coding benchmarks",
    query: "latest LLM coding benchmarks SWE-bench",
    suggestion: "Who leads SWE-bench Verified this year?",
  },
  {
    label: "AI chip funding",
    query: "AI chip startups funding rounds 2025",
    suggestion: "Who raised money for AI chips this year?",
  },
  {
    label: "Return policies",
    query: "major retailer return policy changes online purchases",
    suggestion: "Which retailers tightened return policies recently?",
  },
  {
    label: "Travel advisories",
    query: "current travel advisories Europe",
    suggestion: "What travel advisories are active for Europe?",
  },
] as const;

export const GHOST_SUGGESTION = "Who raised money for AI chips this year?";
