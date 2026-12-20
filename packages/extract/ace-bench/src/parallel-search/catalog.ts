/**
 * Documented Parallel Search Evals catalog. Counts and judge settings come from
 * the vendored harness README / methodology, not from a live run.
 */

import type { ParallelSearchMode, ParallelSearchSuite } from "./types";

export const PARALLEL_SEARCH_EVALS_UPSTREAM = {
  repository: "https://github.com/parallel-web/parallel-search-evals",
  revision: "6d29a42263c24be96211e757940c604fca941972",
  version: "0.1.0",
  license: "MIT",
} as const;

export const DSQA_PINNED_SHA256 =
  "25d48dcf7efa872e5467032e8b8eedf38d301f59a252d0da95cda584baa78396";

export const PARALLEL_SEARCH_SUITES: Record<
  ParallelSearchSuite,
  {
    id: ParallelSearchSuite;
    questions: number;
    description: string;
    sourceKind: "csv" | "jsonl";
    selection: string;
  }
> = {
  dsqa: {
    id: "dsqa",
    questions: 900,
    description:
      "DeepSearchQA: multi-step web research across 17 fields, testing complete answer sets.",
    sourceKind: "csv",
    selection: "First `limit` source-order rows of the pinned DSQA-full.csv export.",
  },
  hle: {
    id: "hle",
    questions: 2158,
    description:
      "Humanity’s Last Exam: text-only expert-written academic questions. Rows with a non-empty image field are excluded.",
    sourceKind: "jsonl",
    selection: 'Only rows with image="". Published text-only count is 2158 before limit.',
  },
};

export const PARALLEL_SEARCH_MODES: readonly ParallelSearchMode[] = [
  "baseline",
  "parallel-fast",
  "parallel-basic",
  "parallel-advanced",
  "parallel-turbo",
];

export const PARALLEL_SEARCH_JUDGE = {
  model: "gpt-6-sol",
  reasoning: "medium",
  maxOutputTokens: 16384,
  dsqa: "Official starter-notebook prompt; question-level fractional F1.",
  hle: "Official JUDGE_PROMPT; strict correctness.",
} as const;

export const PARALLEL_SEARCH_DEFAULTS = {
  questionLimit: 3,
  maxWorkers: 10,
} as const;

export const PARALLEL_SEARCH_ENV = {
  grader: "OPENAI_API_KEY",
  search: "PARALLEL_API_KEY",
  compatible: "COMPATIBLE_API_KEY",
  openai: "OPENAI_API_KEY",
  anthropic: "ANTHROPIC_API_KEY",
  openrouter: "OPENROUTER_API_KEY",
  unbiased: "UNBIASED_API_KEY",
  gemini: "GOOGLE_API_KEY",
} as const;

export function isParallelSearchSuite(value: string): value is ParallelSearchSuite {
  return value === "dsqa" || value === "hle";
}

export function isParallelSearchMode(value: string): value is ParallelSearchMode {
  return (PARALLEL_SEARCH_MODES as readonly string[]).includes(value);
}
