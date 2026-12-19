import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));

export function aceBenchRoot(): string {
  return join(HERE, "..", "..");
}

export function parallelSearchEvalsRoot(): string {
  return join(aceBenchRoot(), "vendor", "parallel-search-evals");
}

export function parallelSearchFixtureRoot(): string {
  return join(HERE, "..", "fixtures", "parallel-search");
}
