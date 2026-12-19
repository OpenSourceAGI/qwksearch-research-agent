import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  DSQA_PINNED_SHA256,
  PARALLEL_SEARCH_EVALS_UPSTREAM,
  PARALLEL_SEARCH_JUDGE,
  PARALLEL_SEARCH_MODES,
  PARALLEL_SEARCH_SUITES,
  assertLocalSourcePath,
  buildFineTuneEval,
  buildParallelSearchEvalArgs,
  buildParallelSearchEvalCommand,
  inspectBenchmarkSource,
  inspectTrainingData,
  missingRequiredEnv,
  parallelSearchEvalsRoot,
  parallelSearchFixtureRoot,
  requiredEnvVars,
  sha256File,
} from "../src/index";

const fixtures = parallelSearchFixtureRoot();
const dsqaFixture = join(fixtures, "synthetic-dsqa.csv");
const hleFixture = join(fixtures, "synthetic-hle.jsonl");
const trainFixture = join(fixtures, "synthetic-train.jsonl");

function walkFiles(dir: string, acc: string[] = []): string[] {
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, name.name);
    if (name.isDirectory()) walkFiles(path, acc);
    else acc.push(path);
  }
  return acc;
}

describe("ACE-BENCH Parallel Search Evals catalog", () => {
  it("documents DSQA 900 and text-only HLE 2158 from the upstream spec", () => {
    expect(PARALLEL_SEARCH_SUITES.dsqa.questions).toBe(900);
    expect(PARALLEL_SEARCH_SUITES.hle.questions).toBe(2158);
    expect(PARALLEL_SEARCH_SUITES.hle.selection).toContain('image=""');
    expect(PARALLEL_SEARCH_MODES).toEqual([
      "baseline",
      "parallel-fast",
      "parallel-basic",
      "parallel-advanced",
      "parallel-turbo",
    ]);
    expect(PARALLEL_SEARCH_JUDGE.model).toBe("gpt-6-sol");
    expect(PARALLEL_SEARCH_EVALS_UPSTREAM.revision).toBe(
      "6d29a42263c24be96211e757940c604fca941972",
    );
    expect(DSQA_PINNED_SHA256).toHaveLength(64);
  });
});

describe("ACE-BENCH Parallel Search Evals local sources", () => {
  it("inspects synthetic DSQA without the private corpus", () => {
    const inspection = inspectBenchmarkSource("dsqa", dsqaFixture, {
      synthetic: true,
      sourceSha256: sha256File(dsqaFixture),
    });
    expect(inspection.selected).toBe(3);
    expect(inspection.synthetic).toBe(true);
  });

  it("selects only HLE rows with image=\"\"", () => {
    const inspection = inspectBenchmarkSource("hle", hleFixture, {
      sourceSha256: sha256File(hleFixture),
    });
    expect(inspection.selected).toBe(3);
    expect(inspection.excludedImageRows).toBe(1);
  });

  it("rejects remote dataset URLs", () => {
    expect(() =>
      assertLocalSourcePath("https://huggingface.co/datasets/cais/hle"),
    ).toThrow(/stay local/);
  });

  it("rejects a checksum mismatch for official DSQA", () => {
    expect(() => inspectBenchmarkSource("dsqa", dsqaFixture)).toThrow(/checksum/);
  });
});

describe("ACE-BENCH Parallel Search Evals CLI construction", () => {
  it("builds a baseline compatible command with explicit endpoint fields", () => {
    const args = buildParallelSearchEvalArgs({
      suite: "dsqa",
      searchEngine: "baseline",
      model: "my-finetune",
      source: dsqaFixture,
      provider: "compatible",
      baseUrl: "https://serve.example/v1",
      api: "chat",
      maxTokens: 4096,
      apiKeyEnv: "COMPATIBLE_API_KEY",
      limit: 3,
      synthetic: true,
      sourceSha256: sha256File(dsqaFixture),
    });
    expect(args).toContain("provider=compatible");
    expect(args).toContain("base_url=https://serve.example/v1");
    expect(args).toContain("api=chat");
    expect(args).toContain("max_tokens=4096");
    expect(args).toContain("api_key_env=COMPATIBLE_API_KEY");
    expect(args).toContain("limit=3");
    expect(args.some((a) => a.toLowerCase().includes("sk-"))).toBe(false);
  });

  it("requires OPENAI_API_KEY and, for search modes, PARALLEL_API_KEY", () => {
    const baseline = requiredEnvVars({
      suite: "dsqa",
      searchEngine: "baseline",
      model: "my-finetune",
      source: dsqaFixture,
      provider: "compatible",
      baseUrl: "http://127.0.0.1:8000/v1",
      api: "chat",
      maxTokens: 1024,
    });
    expect(baseline).toEqual(
      expect.arrayContaining(["OPENAI_API_KEY", "COMPATIBLE_API_KEY"]),
    );
    expect(baseline).not.toContain("PARALLEL_API_KEY");

    const search = requiredEnvVars({
      suite: "hle",
      searchEngine: "parallel-fast",
      model: "my-finetune",
      source: hleFixture,
      provider: "compatible",
      baseUrl: "https://serve.example/v1",
      api: "responses",
      maxTokens: 2048,
      sourceSha256: sha256File(hleFixture),
    });
    expect(search).toContain("PARALLEL_API_KEY");
    expect(search).toContain("OPENAI_API_KEY");
  });

  it("rejects compatible runs missing max_tokens or using remote HTTP", () => {
    expect(() =>
      buildParallelSearchEvalArgs({
        suite: "dsqa",
        searchEngine: "baseline",
        model: "my-finetune",
        source: dsqaFixture,
        provider: "compatible",
        baseUrl: "https://serve.example/v1",
        api: "chat",
        synthetic: true,
        sourceSha256: sha256File(dsqaFixture),
      }),
    ).toThrow(/max_tokens/);

    expect(() =>
      buildParallelSearchEvalArgs({
        suite: "dsqa",
        searchEngine: "baseline",
        model: "my-finetune",
        source: dsqaFixture,
        provider: "compatible",
        baseUrl: "http://serve.example/v1",
        api: "chat",
        maxTokens: 128,
        synthetic: true,
        sourceSha256: sha256File(dsqaFixture),
      }),
    ).toThrow(/HTTPS/);
  });

  it("reports missing env names without reading secret values into argv", () => {
    const command = buildParallelSearchEvalCommand({
      suite: "dsqa",
      searchEngine: "parallel-turbo",
      model: "claude-sonnet-5",
      source: dsqaFixture,
      limit: 3,
      synthetic: true,
      sourceSha256: sha256File(dsqaFixture),
    });
    expect(command.command).toContain("parallel_search_evals.run_eval");
    expect(missingRequiredEnv(command.requiredEnv, {})).toEqual(
      expect.arrayContaining(["OPENAI_API_KEY", "PARALLEL_API_KEY", "ANTHROPIC_API_KEY"]),
    );
  });
});

describe("ACE-BENCH fine-tune eval path", () => {
  it("inspects local custom training data and keeps it off the benchmark source", () => {
    const training = inspectTrainingData(trainFixture);
    expect(training.kind).toBe("file");
    expect(training.bytes).toBeGreaterThan(0);

    const built = buildFineTuneEval({
      trainingData: trainFixture,
      baseUrl: "https://serve.example/v1",
      model: "vast-finetune",
      suite: "dsqa",
      source: dsqaFixture,
      maxTokens: 4096,
      api: "chat",
      apiKeyEnv: "ACE_BENCH_COMPATIBLE_API_KEY",
      synthetic: true,
      sourceSha256: sha256File(dsqaFixture),
      limit: 3,
    });
    expect(built.command.argv).toContain("provider=compatible");
    expect(built.command.argv).toContain("limit=3");
    expect(built.command.argv).toContain("max_workers=1");
    expect(built.command.requiredEnv).toContain("ACE_BENCH_COMPATIBLE_API_KEY");
    expect(built.command.requiredEnv).toContain("OPENAI_API_KEY");
  });

  it("refuses to treat the benchmark file as training data", () => {
    expect(() =>
      buildFineTuneEval({
        trainingData: dsqaFixture,
        baseUrl: "https://serve.example/v1",
        model: "vast-finetune",
        suite: "dsqa",
        source: dsqaFixture,
        maxTokens: 128,
        synthetic: true,
        sourceSha256: sha256File(dsqaFixture),
      }),
    ).toThrow(/different local paths/);
  });
});

describe("ACE-BENCH vendored harness boundary", () => {
  it("keeps the official harness and does not bundle DSQA or HLE corpora", () => {
    const root = parallelSearchEvalsRoot();
    expect(existsSync(join(root, "src", "parallel_search_evals", "run_eval.py"))).toBe(true);
    expect(existsSync(join(root, "LICENSE"))).toBe(true);
    expect(readFileSync(join(root, "LICENSE"), "utf8")).toContain("MIT License");

    const forbidden = walkFiles(root).filter((path) =>
      /(DSQA-full\.csv|cais.?hle|\.parquet$)/i.test(path),
    );
    expect(forbidden).toEqual([]);

    const packageFiles = walkFiles(join(root, "..", ".."));
    expect(packageFiles.some((path) => path.endsWith("DSQA-full.csv"))).toBe(false);
    expect(packageFiles.some((path) => /hle.+\.jsonl$/i.test(path) && !path.includes("synthetic-hle"))).toBe(
      false,
    );
  });

  it("dry-runs the wrapper without keys or private corpora", () => {
    const result = spawnSync(
      "bun",
      [
        "./scripts/run-parallel-search-evals.ts",
        "--finetune",
        "--training-data",
        trainFixture,
        "--base-url",
        "https://serve.example/v1",
        "--model",
        "vast-finetune",
        "--api",
        "chat",
        "--max-tokens",
        "4096",
        "--suite",
        "dsqa",
        "--search-engine",
        "baseline",
        "--source",
        dsqaFixture,
        "--synthetic",
        "--limit",
        "3",
      ],
      { cwd: join(parallelSearchEvalsRoot(), "..", ".."), encoding: "utf8" },
    );
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("provider=compatible");
    expect(result.stdout).toContain("limit=3");
    expect(result.stdout).toContain("OPENAI_API_KEY");
    expect(result.stdout).not.toMatch(/sk-[A-Za-z0-9]/);
  });
});
