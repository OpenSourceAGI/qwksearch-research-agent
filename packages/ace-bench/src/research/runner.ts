import { isLiveMode } from "../cite-search";
import {
  buildResearchCheckedPrompt,
  buildResearchTestPrompt,
} from "./prompts";
import { matchResearchResults } from "./matchers";
import { RESEARCH_SAMPLE_SIZE, sampleResearchQueries } from "./sample";
import { searchResearch as defaultSearchResearch } from "./search";
import type {
  ResearchQuery,
  ResearchQueryResult,
  ResearchRunnerOptions,
  ResearchSampleOptions,
} from "./types";

/** Run one research query through search + checked-prompt assertions. */
export async function runResearchQuery(
  entry: ResearchQuery,
  options: ResearchRunnerOptions = {},
): Promise<ResearchQueryResult> {
  const live = isLiveMode(options.live);
  const testPrompt = buildResearchTestPrompt(entry);
  const checkedPrompt = (options.buildCheckedPrompt ?? buildResearchCheckedPrompt)(
    testPrompt,
  );
  const search = options.search ?? defaultSearchResearch;
  const searchHits = await search({ prompt: testPrompt, live });
  const failures = matchResearchResults(
    searchHits,
    testPrompt.query,
    checkedPrompt,
  );

  return {
    id: entry.id,
    query: entry.query,
    source: entry.source,
    ok: failures.length === 0,
    mode: live ? "live" : "fixture",
    testPrompt,
    checkedPrompt,
    failures,
    searchHits,
  };
}

/** Run many research queries; does not throw on soft failures. */
export async function runResearchQueries(
  entries: ResearchQuery[],
  options: ResearchRunnerOptions = {},
): Promise<ResearchQueryResult[]> {
  const results: ResearchQueryResult[] = [];
  for (const entry of entries) {
    results.push(await runResearchQuery(entry, options));
  }
  return results;
}

/**
 * Sample `sampleSize` (default 100) questions from the full corpus and run
 * the research benchmark. Returns both the sample and per-query results.
 */
export async function runResearchSample(
  sampleOptions: ResearchSampleOptions = {},
  runnerOptions: ResearchRunnerOptions = {},
): Promise<{
  sampleSize: number;
  sample: ResearchQuery[];
  results: ResearchQueryResult[];
  passed: number;
  failed: number;
}> {
  const sample = sampleResearchQueries({
    sampleSize: sampleOptions.sampleSize ?? RESEARCH_SAMPLE_SIZE,
    ...sampleOptions,
  });
  const results = await runResearchQueries(sample, runnerOptions);
  const passed = results.filter((r) => r.ok).length;
  return {
    sampleSize: sample.length,
    sample,
    results,
    passed,
    failed: results.length - passed,
  };
}
