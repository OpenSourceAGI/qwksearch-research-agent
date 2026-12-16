/**
 * @module search-web-api/octen
 * @description Thin Octen Search + Extract client (https://api.octen.ai).
 *
 * Auth: `x-api-key` header (Bearer also accepted by Octen). Key resolution:
 * explicit option → `configureOctenApiKey()` → `OCTEN_API_KEY` env.
 * Missing key degrades gracefully for the engine adapter; direct callers throw.
 */

const OCTEN_API_BASE = "https://api.octen.ai";

/** Module-level override so apps can inject a user/config key without mutating env. */
let configuredApiKey = "";

export interface OctenSearchOptions {
  /** Prefer this key over config/env (per-request / per-user). */
  apiKey?: string;
  count?: number;
  includeDomains?: string[];
  excludeDomains?: string[];
  timeRange?: "day" | "week" | "month" | "year" | "d" | "w" | "m" | "y";
  language?: string[];
  resultType?: "standard" | "dynamic";
  safesearch?: "off" | "strict";
  /** When true, ask Octen for query-relevant highlights (default true). */
  highlight?: boolean;
  fullContent?: boolean;
  format?: "markdown" | "text";
}

export interface OctenSearchResult {
  title: string;
  url: string;
  content: string;
  score: number;
  authors?: string;
  publishedDate?: string;
  favicon?: string;
}

export interface OctenExtractOptions {
  apiKey?: string;
  format?: "markdown" | "text";
  query?: string;
}

export interface OctenExtractResult {
  url: string;
  status: string;
  title?: string;
  content?: string;
  error?: string;
}

interface OctenApiSearchHit {
  title?: string;
  url?: string;
  highlight?: string;
  full_content?: string;
  authors?: string;
  time_published?: string;
  favicon?: string;
}

interface OctenApiEnvelope<T> {
  code?: number;
  msg?: string;
  request_id?: string;
  data?: T;
}

/**
 * Store a user/config Octen API key for subsequent calls in this isolate.
 * Pass empty/undefined to clear and fall back to `OCTEN_API_KEY`.
 */
export const configureOctenApiKey = (apiKey?: string | null) => {
  configuredApiKey = (apiKey ?? "").trim();
};

export const getOctenApiKey = (explicit?: string | null) => {
  const fromArg = (explicit ?? "").trim();
  if (fromArg) return fromArg;
  if (configuredApiKey) return configuredApiKey;
  return (
    (typeof process !== "undefined" ? process.env.OCTEN_API_KEY : "") || ""
  ).trim();
};

export const isOctenConfigured = (explicit?: string | null) => {
  const apiKey = getOctenApiKey(explicit);
  return apiKey.length > 0;
};

async function octenFetch<T>(
  path: string,
  body: Record<string, unknown>,
  apiKey: string,
): Promise<T> {
  const response = await fetch(`${OCTEN_API_BASE}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
    },
    body: JSON.stringify(body),
  });

  const text = await response.text();
  let parsed: OctenApiEnvelope<T> | null = null;
  try {
    parsed = text ? (JSON.parse(text) as OctenApiEnvelope<T>) : null;
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    const msg = parsed?.msg || text || response.statusText;
    throw new Error(`HTTP ${response.status}: ${msg}`);
  }

  if (parsed && typeof parsed.code === "number" && parsed.code !== 0) {
    throw new Error(parsed.msg || `Octen error code ${parsed.code}`);
  }

  return (parsed?.data ?? parsed) as T;
}

/**
 * Web search via `POST /search`. Requires an API key (option, config, or env).
 */
export const searchOcten = async (
  query: string,
  opts?: OctenSearchOptions,
): Promise<{ results: OctenSearchResult[]; suggestions: string[] }> => {
  const apiKey = getOctenApiKey(opts?.apiKey);
  if (!apiKey) {
    throw new Error(
      "Octen API key not configured. Set OCTEN_API_KEY, call configureOctenApiKey(), or pass apiKey.",
    );
  }

  const sanitizedQuery = query.trim();
  if (!sanitizedQuery) {
    return { results: [], suggestions: [] };
  }

  try {
    const data = await octenFetch<{
      query?: string;
      results?: OctenApiSearchHit[];
    }>(
      "/search",
      {
        query: sanitizedQuery,
        count: opts?.count ?? 10,
        include_domains: opts?.includeDomains,
        exclude_domains: opts?.excludeDomains,
        time_range: opts?.timeRange,
        language: opts?.language,
        result_type: opts?.resultType ?? "standard",
        safesearch: opts?.safesearch ?? "strict",
        format: opts?.format ?? "text",
        highlight: {
          enable: opts?.highlight !== false,
        },
        full_content: {
          enable: !!opts?.fullContent,
        },
      },
      apiKey,
    );

    const hits = data?.results ?? [];
    return {
      results: hits
        .filter((r) => r.url && r.title)
        .map((r, index) => ({
          title: r.title || "",
          url: r.url || "",
          content: r.highlight || r.full_content || "",
          score: Math.max(0, 1 - index * 0.05),
          authors: r.authors,
          publishedDate: r.time_published,
          favicon: r.favicon,
        })),
      suggestions: [],
    };
  } catch (error: any) {
    console.error("Octen search error:", error);
    throw new Error(`Octen search failed: ${error.message}`);
  }
};

/**
 * Extract clean content from one or more URLs via `POST /extract`.
 */
export const extractOcten = async (
  urls: string | string[],
  opts?: OctenExtractOptions,
): Promise<OctenExtractResult[]> => {
  const apiKey = getOctenApiKey(opts?.apiKey);
  if (!apiKey) {
    throw new Error(
      "Octen API key not configured. Set OCTEN_API_KEY, call configureOctenApiKey(), or pass apiKey.",
    );
  }

  const list = (Array.isArray(urls) ? urls : [urls])
    .map((u) => u.trim())
    .filter(Boolean)
    .slice(0, 20);

  if (list.length === 0) return [];

  try {
    const data = await octenFetch<{
      results?: Array<{
        url?: string;
        status?: string;
        title?: string;
        full_content?: string;
        error_message?: string;
      }>;
    }>(
      "/extract",
      {
        urls: list,
        format: opts?.format ?? "markdown",
        ...(opts?.query ? { query: opts.query } : {}),
      },
      apiKey,
    );

    return (data?.results ?? []).map((r) => ({
      url: r.url || "",
      status: r.status || "unknown",
      title: r.title,
      content: r.full_content,
      error: r.error_message,
    }));
  } catch (error: any) {
    console.error("Octen extract error:", error);
    throw new Error(`Octen extract failed: ${error.message}`);
  }
};
