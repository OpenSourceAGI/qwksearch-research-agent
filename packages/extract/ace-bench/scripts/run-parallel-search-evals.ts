#!/usr/bin/env bun
/**
 * ACE-BENCH wrapper around the vendored Parallel Search Evals CLI.
 *
 * Default is dry-run: print the official command and required env var names.
 * Pass --execute to run the harness. Credentials stay in the process
 * environment; this script never asks for a pasted key.
 */

import { resolve } from "node:path";
import {
  buildFineTuneEval,
  buildParallelSearchEvalCommand,
  executeParallelSearchEval,
  inspectBenchmarkSource,
  inspectTrainingData,
  isParallelSearchMode,
  isParallelSearchSuite,
  sha256File,
  type CompatibleApi,
  type ParallelSearchEvalOptions,
  type ParallelSearchMode,
  type ParallelSearchProvider,
  type ParallelSearchSuite,
} from "../src/parallel-search/index";

function usage(): string {
  return `ACE-BENCH Parallel Search Evals

Dry-run (default) prints the vendored harness command. --execute runs it.

  bun run parallel-search-evals -- --suite dsqa --search-engine baseline \\
    --provider compatible --model my-finetune --source /abs/DSQA-full.csv \\
    --base-url https://endpoint.example/v1 --api chat --max-tokens 4096 --limit 3

Fine-tuned checkpoint (Vast.ai serve + custom training data kept local):

  bun run parallel-search-evals -- --finetune \\
    --training-data /abs/custom-train.jsonl \\
    --base-url https://endpoint.example/v1 --model my-finetune \\
    --api chat --max-tokens 4096 --api-key-env COMPATIBLE_API_KEY \\
    --suite dsqa --search-engine baseline --source /abs/DSQA-full.csv \\
    --limit 3 --max-workers 1

Inspect a local export without calling providers:

  bun run parallel-search-evals -- --inspect --suite hle --source /abs/hle.jsonl --source-sha256 HEX

Required env var names (values stay in the environment):
  OPENAI_API_KEY          official GPT-6 Sol grader
  PARALLEL_API_KEY        search-enabled modes
  COMPATIBLE_API_KEY      default compatible-route key (or --api-key-env NAME)

This wrapper does not start Vast.ai or model-training jobs and does not
download HLE or DSQA.
`;
}

function argValue(argv: string[], name: string): string | undefined {
  const idx = argv.indexOf(name);
  if (idx === -1) return undefined;
  return argv[idx + 1];
}

function hasFlag(argv: string[], name: string): boolean {
  return argv.includes(name);
}

function parseLimit(raw: string | undefined): number | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === "None" || raw === "none" || raw === "null") return null;
  const n = Number(raw);
  if (!Number.isInteger(n)) throw new Error("limit must be an integer or None");
  return n;
}

function main(): void {
  const argv = process.argv.slice(2);
  if (hasFlag(argv, "--help") || hasFlag(argv, "-h") || argv.length === 0) {
    process.stdout.write(usage());
    return;
  }

  const suiteRaw = argValue(argv, "--suite") ?? "dsqa";
  if (!isParallelSearchSuite(suiteRaw)) throw new Error("Suite must be dsqa or hle");
  const suite = suiteRaw as ParallelSearchSuite;
  const source = argValue(argv, "--source");
  if (!source) throw new Error("Pass --source with a local DSQA CSV or HLE JSONL path");

  const synthetic = hasFlag(argv, "--synthetic");
  let sourceSha256 = argValue(argv, "--source-sha256");
  if (!sourceSha256 && (suite === "hle" || synthetic)) {
    sourceSha256 = sha256File(resolve(source));
  }

  if (hasFlag(argv, "--inspect")) {
    const inspection = inspectBenchmarkSource(suite, source, { synthetic, sourceSha256 });
    process.stdout.write(`${JSON.stringify(inspection, null, 2)}\n`);
    const training = argValue(argv, "--training-data");
    if (training) {
      process.stdout.write(`${JSON.stringify(inspectTrainingData(training), null, 2)}\n`);
    }
    return;
  }

  const searchEngineRaw = argValue(argv, "--search-engine") ?? "baseline";
  if (!isParallelSearchMode(searchEngineRaw)) {
    throw new Error("Select baseline or a supported Parallel mode");
  }
  const searchEngine = searchEngineRaw as ParallelSearchMode;
  const model = argValue(argv, "--model");
  if (!model) throw new Error("Pass --model with the served model id");

  const limit = parseLimit(argValue(argv, "--limit"));
  const maxWorkersRaw = argValue(argv, "--max-workers");
  const maxWorkers = maxWorkersRaw === undefined ? undefined : Number(maxWorkersRaw);
  const outputDir = argValue(argv, "--output-dir");
  const execute = hasFlag(argv, "--execute");

  if (hasFlag(argv, "--finetune")) {
    const trainingData = argValue(argv, "--training-data");
    const baseUrl = argValue(argv, "--base-url");
    const maxTokensRaw = argValue(argv, "--max-tokens");
    if (!trainingData) throw new Error("Fine-tune eval requires --training-data with a local path");
    if (!baseUrl) throw new Error("Fine-tune eval requires --base-url of the OpenAI-compatible endpoint");
    if (!maxTokensRaw) throw new Error("Fine-tune eval requires --max-tokens");
    const built = buildFineTuneEval({
      trainingData,
      baseUrl,
      model,
      suite,
      source,
      api: (argValue(argv, "--api") as CompatibleApi | undefined) ?? "chat",
      maxTokens: Number(maxTokensRaw),
      apiKeyEnv: argValue(argv, "--api-key-env") ?? "COMPATIBLE_API_KEY",
      searchEngine,
      limit: limit === undefined ? 3 : limit,
      maxWorkers: maxWorkers ?? 1,
      sourceSha256,
      synthetic,
      outputDir,
    });
    process.stdout.write(`Training data: ${built.trainingData.path} (${built.trainingData.bytes} bytes)\n`);
    process.stdout.write(`Required env: ${built.command.requiredEnv.join(", ")}\n`);
    process.stdout.write(`cwd: ${built.command.cwd}\n`);
    process.stdout.write(`${built.command.command}\n`);
    if (execute) {
      const result = executeParallelSearchEval(built.command);
      process.stdout.write(result.stdout);
      process.stderr.write(result.stderr);
      process.exit(result.status ?? 1);
    }
    return;
  }

  const opts: ParallelSearchEvalOptions = {
    suite,
    searchEngine,
    model,
    source,
    provider: argValue(argv, "--provider") as ParallelSearchProvider | undefined,
    baseUrl: argValue(argv, "--base-url"),
    api: argValue(argv, "--api") as CompatibleApi | undefined,
    maxTokens: argValue(argv, "--max-tokens") ? Number(argValue(argv, "--max-tokens")) : undefined,
    apiKeyEnv: argValue(argv, "--api-key-env"),
    limit,
    maxWorkers,
    sourceSha256,
    synthetic,
    outputDir,
  };
  const command = buildParallelSearchEvalCommand(opts);
  process.stdout.write(`Required env: ${command.requiredEnv.join(", ")}\n`);
  process.stdout.write(`cwd: ${command.cwd}\n`);
  process.stdout.write(`${command.command}\n`);
  if (execute) {
    const result = executeParallelSearchEval(command);
    process.stdout.write(result.stdout);
    process.stderr.write(result.stderr);
    process.exit(result.status ?? 1);
  }
}

try {
  main();
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
}
