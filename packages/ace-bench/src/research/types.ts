/**
 * ACE-BENCH research / queries benchmarking — distinct from article & cite
 * extraction. Corpus questions are sampled each run; soft checked-prompts
 * assert top search results.
 */

import type { AceCiteSearchHit, AceMatchFailure } from "../types";

export type ResearchCorpusSource = "quora" | "science";

/** One question from the research fixture corpus. */
export interface ResearchQuery {
  /** Stable id: `{source}-{index}` (index in the source JSON array). */
  id: string;
  query: string;
  source: ResearchCorpusSource;
  /** Zero-based index within the source JSON file. */
  index: number;
}

/**
 * Test prompt — the research question presented to search.
 * Built from a sampled corpus entry (and optional category hint).
 */
export interface ResearchTestPrompt {
  id: string;
  query: string;
  source: ResearchCorpusSource;
  /** Optional QwkSearch category forwarded in live mode. */
  cat?: string;
}

/**
 * Checked prompt — soft assertions that determine pass/fail for top results.
 * Applied identically in fixture-mock and live modes.
 */
export interface ResearchCheckedPrompt {
  /** Minimum number of top hits required. */
  minResults: number;
  /** Every hit must have a non-empty title and url. */
  requireTitleAndUrl: boolean;
  /**
   * At least one hit's title+content must share this many significant tokens
   * with the query (case-insensitive). Soft relevance check.
   */
  minQueryTokenOverlap: number;
  /** Substrings that at least one result URL must include (optional). */
  resultUrlIncludes?: string[];
  /** Substrings that at least one result title must include (optional). */
  resultTitleIncludes?: string[];
}

export interface ResearchSearchHit extends AceCiteSearchHit {}

export interface ResearchQueryResult {
  id: string;
  query: string;
  source: ResearchCorpusSource;
  ok: boolean;
  mode: "fixture" | "live";
  testPrompt: ResearchTestPrompt;
  checkedPrompt: ResearchCheckedPrompt;
  failures: AceMatchFailure[];
  searchHits: ResearchSearchHit[];
}

export interface ResearchSampleOptions {
  /** How many questions to draw. Default 100. */
  sampleSize?: number;
  /**
   * Optional RNG seed for reproducible samples.
   * Falls back to `ACE_BENCH_RESEARCH_SEED` when set; otherwise non-deterministic.
   */
  seed?: number | string;
  /** Restrict to one corpus source. */
  source?: ResearchCorpusSource;
}

export interface ResearchRunnerOptions {
  /** Force live network / API. Defaults to `ACE_BENCH_LIVE=1`. */
  live?: boolean;
  /** Override search (tests inject fakes). */
  search?: (input: {
    prompt: ResearchTestPrompt;
    live: boolean;
  }) => Promise<ResearchSearchHit[]>;
  /** Override checked-prompt builder (tests inject custom assertions). */
  buildCheckedPrompt?: (prompt: ResearchTestPrompt) => ResearchCheckedPrompt;
}
