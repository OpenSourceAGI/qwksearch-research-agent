/**
 * Evaluate a fine-tuned checkpoint against Parallel Search Evals.
 *
 * Training (Vast.ai + custom data) happens outside this package. ACE-BENCH
 * only inspects the local training-data path and builds a compatible-endpoint
 * eval command. It does not start paid Vast or model jobs.
 */

import { readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { buildParallelSearchEvalCommand } from "./cli";
import type {
  BuiltEvalCommand,
  FineTuneEvalOptions,
  TrainingDataInspection,
} from "./types";

export function inspectTrainingData(trainingData: string): TrainingDataInspection {
  if (!trainingData?.trim()) {
    throw new Error(
      "Custom training data must be supplied as a local path. ACE-BENCH does not download training corpora.",
    );
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(trainingData) && !/^[a-zA-Z]:[\\/]/.test(trainingData)) {
    throw new Error("Custom training data must stay local; remote URLs are not accepted.");
  }
  const path = resolve(trainingData);
  let st;
  try {
    st = statSync(path);
  } catch {
    throw new Error(`Local training data is missing: ${path}`);
  }
  if (st.isFile()) {
    if (st.size === 0) throw new Error("Local training data file is empty");
    return { path, kind: "file", files: [path], bytes: st.size };
  }
  if (!st.isDirectory()) {
    throw new Error("Training data must be a local file or directory");
  }
  const files = readdirSync(path)
    .map((name) => join(path, name))
    .filter((file) => {
      try {
        return statSync(file).isFile();
      } catch {
        return false;
      }
    })
    .sort();
  if (files.length === 0) {
    throw new Error("Training data directory contains no files");
  }
  const bytes = files.reduce((sum, file) => sum + statSync(file).size, 0);
  return { path, kind: "directory", files, bytes };
}

export function buildFineTuneEval(opts: FineTuneEvalOptions): {
  trainingData: TrainingDataInspection;
  command: BuiltEvalCommand;
} {
  const trainingData = inspectTrainingData(opts.trainingData);
  const sourcePath = resolve(opts.source);
  if (trainingData.files.some((file) => file === sourcePath) || trainingData.path === sourcePath) {
    throw new Error(
      "Training data and the benchmark source must be different local paths. Do not train on DSQA or HLE.",
    );
  }
  const command = buildParallelSearchEvalCommand({
    suite: opts.suite,
    searchEngine: opts.searchEngine ?? "baseline",
    model: opts.model,
    source: opts.source,
    provider: "compatible",
    baseUrl: opts.baseUrl,
    api: opts.api ?? "chat",
    maxTokens: opts.maxTokens,
    apiKeyEnv: opts.apiKeyEnv ?? "COMPATIBLE_API_KEY",
    limit: opts.limit === undefined ? 3 : opts.limit,
    maxWorkers: opts.maxWorkers ?? 1,
    sourceSha256: opts.sourceSha256,
    synthetic: opts.synthetic,
    outputDir: opts.outputDir,
  });
  return { trainingData, command };
}
