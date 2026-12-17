import { NextResponse } from "next/server";
import { createSearchHandler } from "research-agent-ui/api";
import { withCors, corsPreflight } from "@/lib/cors";
import {
  playgroundBodyToAgentParams,
  type PlaygroundSearchRequestBody,
  type SearchMode,
  type RecencyFilter,
} from "@/lib/playground/search-request";

const agentSearch = createSearchHandler({
  searxngDomain: "https://search.qwksearch.com",
});

function parseBody(raw: unknown): PlaygroundSearchRequestBody | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const query = typeof o.query === "string" ? o.query : "";
  const search_queries = Array.isArray(o.search_queries)
    ? o.search_queries.filter((q): q is string => typeof q === "string")
    : [];
  const objective = typeof o.objective === "string" ? o.objective : "";
  const category = typeof o.category === "string" ? o.category : "general";
  const mode = (
    ["fast", "balanced", "deep"].includes(o.mode as string)
      ? o.mode
      : "fast"
  ) as SearchMode;
  const recency = (
    ["day", "week", "month", "year"].includes(o.recency as string)
      ? o.recency
      : null
  ) as RecencyFilter;
  const domains = Array.isArray(o.domains)
    ? o.domains.filter((d): d is string => typeof d === "string")
    : [];
  const safesearch = Boolean(o.safesearch);
  const page =
    typeof o.page === "number" && Number.isFinite(o.page) && o.page > 0
      ? Math.floor(o.page)
      : 1;
  const lang = typeof o.lang === "string" && o.lang ? o.lang : "en-US";

  return {
    query,
    search_queries,
    objective,
    category,
    mode,
    recency: recency ?? undefined,
    domains: domains.length ? domains : undefined,
    safesearch,
    page,
    lang,
  };
}

async function postSearch(request: Request): Promise<Response> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const body = parseBody(raw);
  if (!body) {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const params = playgroundBodyToAgentParams(body);
  if (!params.get("q")?.trim()) {
    return NextResponse.json(
      { error: "Query is required", results: [] },
      { status: 400 },
    );
  }

  const url = new URL(request.url);
  url.pathname = "/api/agent/search";
  url.search = params.toString();

  const agentReq = new Request(url.toString(), {
    method: "GET",
    headers: request.headers,
  });

  return agentSearch.GET(agentReq);
}

export const POST = withCors(postSearch);
export const OPTIONS = corsPreflight;
