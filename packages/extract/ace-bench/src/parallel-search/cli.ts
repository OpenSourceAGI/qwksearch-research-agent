/**
 * Build `python -m parallel_search_evals.run_eval` invocations. Credential
 * values never belong on the command line; only environment variable names.
 */

import { isIP } from "node:net";
import { isParallelSearchMode, isParallelSearchSuite, PARALLEL_SEARCH_ENV } from "./catalog";
import { parallelSearchEvalsRoot } from "./paths";
import type {
  BuiltEvalCommand,
  ParallelSearchEvalOptions,
  ParallelSearchProvider,
} from "./types";

const API_KEY_ENV = /^[A-Z_][A-Z0-9_]*$/;

function assertCompatibleUrl(baseUrl: string): void {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error("Compatible base_url requires HTTP(S), a host, and no credentials/query/fragment");
  }
  if (
    (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
    !parsed.hostname ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash
  ) {
    throw new Error("Compatible base_url requires HTTP(S), a host, and no credentials/query/fragment");
  }
  if (parsed.protocol === "http:") {
    const host = parsed.hostname;
    const loopback = host === "localhost" || (isIP(host) !== 0 && isLoopbackIp(host));
    if (!loopback) {
      throw new Error("Remote compatible base_url requires HTTPS");
    }
  }
}

function isLoopbackIp(host: string): boolean {
  if (host === "::1") return true;
  return host.startsWith("127.");
}

export function resolveProvider(opts: ParallelSearchEvalOptions): ParallelSearchProvider | undefined {
  if (opts.provider) return opts.provider;
  if (opts.model.startsWith("gpt")) return "openai";
  if (opts.model.startsWith("claude")) return "anthropic";
  return undefined;
}

export function requiredEnvVars(opts: ParallelSearchEvalOptions): string[] {
  const names = new Set<string>([PARALLEL_SEARCH_ENV.grader]);
  if (opts.searchEngine !== "baseline") names.add(PARALLEL_SEARCH_ENV.search);
  const provider = resolveProvider(opts);
  if (provider === "compatible") {
    names.add(opts.apiKeyEnv || PARALLEL_SEARCH_ENV.compatible);
  } else if (provider === "anthropic") names.add(PARALLEL_SEARCH_ENV.anthropic);
  else if (provider === "openrouter") names.add(PARALLEL_SEARCH_ENV.openrouter);
  else if (provider === "unbiased") names.add(PARALLEL_SEARCH_ENV.unbiased);
  else if (provider === "gemini") names.add(PARALLEL_SEARCH_ENV.gemini);
  else if (provider === "openai") names.add(PARALLEL_SEARCH_ENV.openai);
  return [...names];
}

export function validateParallelSearchEvalOptions(opts: ParallelSearchEvalOptions): void {
  if (!isParallelSearchSuite(opts.suite)) {
    throw new Error("Suite must be dsqa or hle");
  }
  if (!isParallelSearchMode(opts.searchEngine)) {
    throw new Error("Select baseline or a supported Parallel mode");
  }
  if (!opts.model?.trim()) throw new Error("model is required");
  if (!opts.source?.trim()) {
    throw new Error("A local source path is required. DSQA and HLE corpora are not bundled.");
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(opts.source) && !/^[a-zA-Z]:[\\/]/.test(opts.source)) {
    throw new Error(
      "Dataset corpora must stay local. ACE-BENCH does not download or redistribute HLE or DSQA.",
    );
  }
  if (opts.limit !== undefined && opts.limit !== null && opts.limit < 1) {
    throw new Error("Limit must be positive");
  }
  if (opts.suite === "hle" && !opts.sourceSha256) {
    throw new Error("HLE sources require sourceSha256 of the local JSONL export");
  }
  if (opts.suite === "dsqa" && opts.synthetic && !opts.sourceSha256) {
    throw new Error("Synthetic DSQA sources require sourceSha256");
  }

  const provider = resolveProvider(opts);
  if (!provider) {
    throw new Error("Other routes require an explicit provider");
  }
  if (provider === "compatible") {
    if (!opts.baseUrl) {
      throw new Error("Compatible routes require an explicit base_url");
    }
    assertCompatibleUrl(opts.baseUrl);
    if (opts.api !== "chat" && opts.api !== "responses") {
      throw new Error("Compatible api must be responses or chat");
    }
    if (opts.maxTokens === undefined || opts.maxTokens <= 0) {
      throw new Error("Compatible routes require an explicit positive max_tokens");
    }
    if (opts.apiKeyEnv && !API_KEY_ENV.test(opts.apiKeyEnv)) {
      throw new Error("api_key_env accepts uppercase environment-variable names, not credential values");
    }
  }
}

export function buildParallelSearchEvalArgs(opts: ParallelSearchEvalOptions): string[] {
  validateParallelSearchEvalOptions(opts);
  const provider = resolveProvider(opts)!;
  const argv = [
    `provider=${provider}`,
    `model=${opts.model}`,
    `suite=${opts.suite}`,
    `search_engine=${opts.searchEngine}`,
    `source=${opts.source}`,
    `limit=${opts.limit === undefined ? 3 : opts.limit === null ? "None" : String(opts.limit)}`,
  ];
  if (opts.maxWorkers !== undefined) argv.push(`max_workers=${opts.maxWorkers}`);
  if (opts.outputDir) argv.push(`output_dir=${opts.outputDir}`);
  if (opts.sourceSha256) argv.push(`source_sha256=${opts.sourceSha256}`);
  if (opts.synthetic) argv.push("synthetic=True");
  if (opts.filterBenchmarks === false) argv.push("filter_benchmarks=False");
  if (provider === "compatible") {
    argv.push(`base_url=${opts.baseUrl}`);
    argv.push(`api=${opts.api}`);
    argv.push(`max_tokens=${opts.maxTokens}`);
    if (opts.apiKeyEnv) argv.push(`api_key_env=${opts.apiKeyEnv}`);
  } else if (opts.maxTokens !== undefined) {
    argv.push(`max_tokens=${opts.maxTokens}`);
  }
  return argv;
}

export function buildParallelSearchEvalCommand(
  opts: ParallelSearchEvalOptions,
): BuiltEvalCommand {
  const argv = buildParallelSearchEvalArgs(opts);
  const cwd = parallelSearchEvalsRoot();
  const pythonModule = "parallel_search_evals.run_eval";
  const command = ["python", "-m", pythonModule, ...argv].join(" ");
  return {
    pythonModule,
    argv,
    command,
    requiredEnv: requiredEnvVars(opts),
    cwd,
  };
}

export function missingRequiredEnv(
  required: string[],
  env: NodeJS.ProcessEnv = process.env,
): string[] {
  return required.filter((name) => !env[name]?.trim());
}
