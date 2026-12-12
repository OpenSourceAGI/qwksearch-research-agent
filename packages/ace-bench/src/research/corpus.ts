import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ResearchCorpusSource, ResearchQuery } from "./types";

const RESEARCH_ROOT = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "fixtures",
  "research",
);

const CORPUS_FILES: Record<ResearchCorpusSource, string> = {
  quora: "quora-queries-15k.json",
  science: "science-queries-10k.json",
};

let cachedCorpus: ResearchQuery[] | null = null;

function loadSource(source: ResearchCorpusSource): ResearchQuery[] {
  const path = join(RESEARCH_ROOT, CORPUS_FILES[source]);
  const raw = JSON.parse(readFileSync(path, "utf8")) as unknown;
  if (!Array.isArray(raw)) {
    throw new Error(`Research corpus ${CORPUS_FILES[source]} must be a JSON array`);
  }
  const out: ResearchQuery[] = [];
  for (let index = 0; index < raw.length; index++) {
    const query = raw[index];
    if (typeof query !== "string" || !query.trim()) {
      throw new Error(
        `Research corpus ${CORPUS_FILES[source]} entry ${index} must be a non-empty string`,
      );
    }
    out.push({
      id: `${source}-${index}`,
      query,
      source,
      index,
    });
  }
  return out;
}

/** Absolute path to the research fixture directory. */
export function researchFixturesRoot(): string {
  return RESEARCH_ROOT;
}

/** Filenames for the two corpus JSON files. */
export function researchCorpusFiles(): Record<ResearchCorpusSource, string> {
  return { ...CORPUS_FILES };
}

/**
 * Load every question from both corpus JSON files (all entries, in file order:
 * quora then science). Results are cached in-process.
 */
export function loadResearchCorpus(filter?: {
  source?: ResearchCorpusSource;
}): ResearchQuery[] {
  if (!cachedCorpus) {
    cachedCorpus = [...loadSource("quora"), ...loadSource("science")];
  }
  if (!filter?.source) return cachedCorpus.slice();
  return cachedCorpus.filter((q) => q.source === filter.source);
}

/** Counts per source (and total). */
export function countResearchCorpus(): Record<ResearchCorpusSource | "total", number> {
  const all = loadResearchCorpus();
  const quora = all.filter((q) => q.source === "quora").length;
  const science = all.filter((q) => q.source === "science").length;
  return { quora, science, total: all.length };
}

/** Test helper: clear the in-process corpus cache. */
export function clearResearchCorpusCache(): void {
  cachedCorpus = null;
}
