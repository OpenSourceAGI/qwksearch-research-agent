/**
 * Optional live execution of the vendored harness. Default ACE-BENCH tests
 * never call this: they stay offline and do not need API keys or private corpora.
 */

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { missingRequiredEnv } from "./cli";
import { parallelSearchEvalsRoot } from "./paths";
import type { BuiltEvalCommand } from "./types";

function pythonCandidates(): string[] {
  return ["python3.12", "python3", "python"].filter(Boolean);
}

export function harnessPythonPath(): string {
  return join(parallelSearchEvalsRoot(), "src");
}

export function executeParallelSearchEval(
  command: BuiltEvalCommand,
  env: NodeJS.ProcessEnv = process.env,
): { status: number | null; stdout: string; stderr: string } {
  const missing = missingRequiredEnv(command.requiredEnv, env);
  if (missing.length) {
    throw new Error(
      `Missing required environment variables: ${missing.join(", ")}. Set them privately in the process environment.`,
    );
  }
  const cwd = command.cwd;
  if (!existsSync(join(cwd, "src", "parallel_search_evals", "run_eval.py"))) {
    throw new Error("Vendored Parallel Search Evals harness is missing");
  }

  const uv = spawnSync("uv", ["--version"], { encoding: "utf8" });
  if (uv.status === 0) {
    const result = spawnSync(
      "uv",
      ["run", "--frozen", "python", "-m", command.pythonModule, ...command.argv],
      {
        cwd,
        env: { ...env, PYTHONPATH: harnessPythonPath() },
        encoding: "utf8",
      },
    );
    return { status: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
  }

  for (const bin of pythonCandidates()) {
    const probe = spawnSync(bin, ["-c", "import parallel_search_evals"], {
      cwd,
      env: { ...env, PYTHONPATH: harnessPythonPath() },
      encoding: "utf8",
    });
    if (probe.status !== 0) continue;
    const result = spawnSync(bin, ["-m", command.pythonModule, ...command.argv], {
      cwd,
      env: { ...env, PYTHONPATH: harnessPythonPath() },
      encoding: "utf8",
    });
    return { status: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
  }

  throw new Error(
    "Install the vendored harness with Python 3.12 (uv sync --frozen --python 3.12 in vendor/parallel-search-evals) before a live run.",
  );
}
