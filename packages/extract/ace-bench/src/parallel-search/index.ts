/**
 * ACE-BENCH Parallel Search Evals section.
 *
 * Vendors the official harness and wraps local-source inspection, CLI
 * construction, and fine-tuned / OpenAI-compatible model evaluation.
 * Existing extraction and research benches are unchanged.
 */

export type {
  ParallelSearchSuite,
  ParallelSearchMode,
  ParallelSearchProvider,
  CompatibleApi,
  ParallelSearchEvalOptions,
  FineTuneEvalOptions,
  SourceInspection,
  TrainingDataInspection,
  BuiltEvalCommand,
} from "./types";

export {
  PARALLEL_SEARCH_EVALS_UPSTREAM,
  DSQA_PINNED_SHA256,
  PARALLEL_SEARCH_SUITES,
  PARALLEL_SEARCH_MODES,
  PARALLEL_SEARCH_JUDGE,
  PARALLEL_SEARCH_DEFAULTS,
  PARALLEL_SEARCH_ENV,
  isParallelSearchSuite,
  isParallelSearchMode,
} from "./catalog";

export {
  aceBenchRoot,
  parallelSearchEvalsRoot,
  parallelSearchFixtureRoot,
} from "./paths";

export {
  sha256File,
  assertLocalSourcePath,
  inspectBenchmarkSource,
} from "./source";

export {
  resolveProvider,
  requiredEnvVars,
  validateParallelSearchEvalOptions,
  buildParallelSearchEvalArgs,
  buildParallelSearchEvalCommand,
  missingRequiredEnv,
} from "./cli";

export { inspectTrainingData, buildFineTuneEval } from "./finetune";

export { executeParallelSearchEval, harnessPythonPath } from "./run";
