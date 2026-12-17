import type {
  ResearchCheckedPrompt,
  ResearchCorpusSource,
  ResearchQuery,
  ResearchTestPrompt,
} from "./types";

/** Default soft checks applied to every sampled research query. */
export const DEFAULT_RESEARCH_CHECKED_PROMPT: ResearchCheckedPrompt = {
  minResults: 3,
  requireTitleAndUrl: true,
  minQueryTokenOverlap: 1,
};

const STOPWORDS = new Set([
  "a",
  "an",
  "the",
  "and",
  "or",
  "but",
  "if",
  "in",
  "on",
  "at",
  "to",
  "for",
  "of",
  "is",
  "are",
  "was",
  "were",
  "be",
  "been",
  "being",
  "do",
  "does",
  "did",
  "how",
  "what",
  "when",
  "where",
  "why",
  "which",
  "who",
  "whom",
  "can",
  "could",
  "should",
  "would",
  "will",
  "with",
  "from",
  "by",
  "as",
  "it",
  "its",
  "this",
  "that",
  "these",
  "those",
  "i",
  "you",
  "we",
  "they",
  "he",
  "she",
  "my",
  "your",
  "our",
  "their",
  "any",
  "some",
  "all",
  "into",
  "about",
  "than",
  "then",
  "there",
  "here",
  "not",
  "no",
  "yes",
]);

/** Significant tokens from a query (lowercase, stopwords dropped, len >= 3). */
export function significantQueryTokens(query: string): string[] {
  const tokens = query
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/[\s-]+/)
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t));
  return [...new Set(tokens)];
}

/**
 * Build a test prompt from a corpus query.
 * Science questions hint `cat=science` for live QwkSearch routing.
 */
export function buildResearchTestPrompt(entry: ResearchQuery): ResearchTestPrompt {
  return {
    id: entry.id,
    query: entry.query,
    source: entry.source,
    ...(entry.source === "science" ? { cat: "science" } : {}),
  };
}

/**
 * Build the checked prompt (pass/fail criteria) for a test prompt.
 * Defaults are soft enough for live ranking churn while still catching empty
 * or irrelevant fixture/live failures.
 */
export function buildResearchCheckedPrompt(
  prompt: ResearchTestPrompt,
  overrides?: Partial<ResearchCheckedPrompt>,
): ResearchCheckedPrompt {
  void prompt; // reserved for per-query specialization
  return {
    ...DEFAULT_RESEARCH_CHECKED_PROMPT,
    ...overrides,
  };
}

/** Map sampled corpus entries to test prompts. */
export function buildResearchTestPrompts(
  entries: ResearchQuery[],
): ResearchTestPrompt[] {
  return entries.map(buildResearchTestPrompt);
}

/** Human label for reports. */
export function describeResearchSource(source: ResearchCorpusSource): string {
  return source === "quora" ? "Quora-style queries" : "Science research queries";
}
