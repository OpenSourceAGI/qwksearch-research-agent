import { loadResearchCorpus } from "./corpus";
import type { ResearchQuery, ResearchSampleOptions } from "./types";

/** Default questions drawn per research-bench run. */
export const RESEARCH_SAMPLE_SIZE = 100;

/**
 * Mulberry32 — tiny seeded PRNG so sample draws can be reproduced via
 * `ACE_BENCH_RESEARCH_SEED` or `options.seed`.
 */
export function createSeededRng(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hash a string seed into a 32-bit integer. */
export function hashSeed(seed: string | number): number {
  if (typeof seed === "number" && Number.isFinite(seed)) {
    return seed >>> 0;
  }
  const s = String(seed);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function resolveSeed(explicit?: number | string): number | undefined {
  if (explicit !== undefined && explicit !== null && String(explicit).length > 0) {
    return hashSeed(explicit);
  }
  const env = process.env.ACE_BENCH_RESEARCH_SEED;
  if (env !== undefined && env !== "") return hashSeed(env);
  return undefined;
}

/**
 * Randomly select `sampleSize` (default 100) questions from the full research
 * corpus via Fisher–Yates. When a seed is provided (option or
 * `ACE_BENCH_RESEARCH_SEED`), the draw is deterministic; otherwise `Math.random`.
 */
export function sampleResearchQueries(
  options: ResearchSampleOptions = {},
): ResearchQuery[] {
  const corpus = loadResearchCorpus(
    options.source ? { source: options.source } : undefined,
  );
  const sampleSize = options.sampleSize ?? RESEARCH_SAMPLE_SIZE;
  if (sampleSize < 1) {
    throw new Error(`sampleSize must be >= 1 (got ${sampleSize})`);
  }
  if (sampleSize > corpus.length) {
    throw new Error(
      `sampleSize ${sampleSize} exceeds corpus size ${corpus.length}`,
    );
  }

  const seed = resolveSeed(options.seed);
  const random = seed === undefined ? Math.random : createSeededRng(seed);

  // Partial Fisher–Yates: shuffle only the first `sampleSize` slots.
  const pool = corpus.slice();
  for (let i = 0; i < sampleSize; i++) {
    const j = i + Math.floor(random() * (pool.length - i));
    const tmp = pool[i]!;
    pool[i] = pool[j]!;
    pool[j] = tmp;
  }
  return pool.slice(0, sampleSize);
}
