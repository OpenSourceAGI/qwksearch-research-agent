/**
 * ACE-BENCH research / queries benchmarking section.
 *
 * Distinct from article & cite extraction: samples 100 questions from the
 * Quora + science corpora, searches via fixture mocks or live QwkSearch, and
 * scores results with checked prompts.
 */
export type {
  ResearchCorpusSource,
  ResearchQuery,
  ResearchTestPrompt,
  ResearchCheckedPrompt,
  ResearchSearchHit,
  ResearchQueryResult,
  ResearchSampleOptions,
  ResearchRunnerOptions,
} from "./types";

export {
  loadResearchCorpus,
  countResearchCorpus,
  researchFixturesRoot,
  researchCorpusFiles,
  clearResearchCorpusCache,
} from "./corpus";

export {
  RESEARCH_SAMPLE_SIZE,
  sampleResearchQueries,
  createSeededRng,
  hashSeed,
} from "./sample";

export {
  DEFAULT_RESEARCH_CHECKED_PROMPT,
  significantQueryTokens,
  buildResearchTestPrompt,
  buildResearchCheckedPrompt,
  buildResearchTestPrompts,
  describeResearchSource,
} from "./prompts";

export { matchResearchResults } from "./matchers";

export {
  searchResearch,
  searchResearchFromFixture,
  searchResearchLive,
} from "./search";

export {
  runResearchQuery,
  runResearchQueries,
  runResearchSample,
} from "./runner";
