/**
 * ACE-BENCH Parallel Search Evals — types for the vendored harness wrapper.
 * Dataset rows stay on local disk; this layer never downloads HLE or DSQA.
 */

export type ParallelSearchSuite = "dsqa" | "hle";

export type ParallelSearchMode =
  | "baseline"
  | "parallel-fast"
  | "parallel-basic"
  | "parallel-advanced"
  | "parallel-turbo";

export type ParallelSearchProvider =
  | "openai"
  | "anthropic"
  | "openrouter"
  | "unbiased"
  | "compatible"
  | "gemini"
  | "vertex";

export type CompatibleApi = "chat" | "responses";

export interface ParallelSearchEvalOptions {
  suite: ParallelSearchSuite;
  searchEngine: ParallelSearchMode;
  model: string;
  /** Absolute or relative path to a local DSQA CSV or HLE JSONL export. */
  source: string;
  provider?: ParallelSearchProvider;
  baseUrl?: string;
  api?: CompatibleApi;
  maxTokens?: number;
  /** Environment variable NAME, never a credential value. */
  apiKeyEnv?: string;
  limit?: number | null;
  maxWorkers?: number;
  sourceSha256?: string;
  synthetic?: boolean;
  outputDir?: string;
  filterBenchmarks?: boolean;
}

export interface FineTuneEvalOptions {
  /** Local custom training data used to produce the checkpoint. Not an eval corpus. */
  trainingData: string;
  /** OpenAI-compatible endpoint serving the fine-tuned checkpoint (often on Vast.ai). */
  baseUrl: string;
  model: string;
  suite: ParallelSearchSuite;
  source: string;
  api?: CompatibleApi;
  maxTokens: number;
  apiKeyEnv?: string;
  searchEngine?: ParallelSearchMode;
  limit?: number | null;
  maxWorkers?: number;
  sourceSha256?: string;
  synthetic?: boolean;
  outputDir?: string;
}

export interface SourceInspection {
  suite: ParallelSearchSuite;
  path: string;
  sha256: string;
  selected: number;
  excludedImageRows?: number;
  synthetic: boolean;
}

export interface TrainingDataInspection {
  path: string;
  kind: "file" | "directory";
  files: string[];
  bytes: number;
}

export interface BuiltEvalCommand {
  pythonModule: string;
  argv: string[];
  command: string;
  requiredEnv: string[];
  cwd: string;
}
