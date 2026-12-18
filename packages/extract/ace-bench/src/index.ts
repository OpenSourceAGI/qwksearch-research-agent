/**
 * ACE-BENCH — Article & Cite Extraction Benchmark, plus research / queries
 * benchmarking (Quora + science corpora, random-100 sampling).
 *
 * Vitest-friendly fixtures and runners for extract.js.org packages
 * (webpage, PDF, YouTube) plus QwkSearch cite search and research queries.
 */
export type {
  AceKind,
  AceFixture,
  AceExpectedCite,
  AceExpectedContent,
  AceExpectedCiteSearch,
  AceCiteSearchHit,
  AceExtractedArticle,
  AceMatchFailure,
  AceFixtureResult,
  AceRunnerOptions,
} from "./types";

export {
  listFixtures,
  readFixtureSource,
  fixturesRoot,
  countByKind,
} from "./load-fixtures";

export { ACE_FIXTURES } from "./fixtures/catalog";

export {
  matchCite,
  matchContent,
  matchCiteSearch,
} from "./matchers";

export {
  isLiveMode,
  resolveApiKey,
  searchCites,
  searchCitesFromFixture,
  searchCitesLive,
} from "./cite-search";

export {
  runFixture,
  runFixtures,
  extractFromFixtureSource,
  extractLive,
} from "./runner";

/** Research / queries benchmarking (distinct from article & cite extraction). */
export type {
  ResearchCorpusSource,
  ResearchQuery,
  ResearchTestPrompt,
  ResearchCheckedPrompt,
  ResearchSearchHit,
  ResearchQueryResult,
  ResearchSampleOptions,
  ResearchRunnerOptions,
} from "./research/index";

export {
  loadResearchCorpus,
  countResearchCorpus,
  researchFixturesRoot,
  researchCorpusFiles,
  clearResearchCorpusCache,
  RESEARCH_SAMPLE_SIZE,
  sampleResearchQueries,
  createSeededRng,
  hashSeed,
  DEFAULT_RESEARCH_CHECKED_PROMPT,
  significantQueryTokens,
  buildResearchTestPrompt,
  buildResearchCheckedPrompt,
  buildResearchTestPrompts,
  describeResearchSource,
  matchResearchResults,
  searchResearch,
  searchResearchFromFixture,
  searchResearchLive,
  runResearchQuery,
  runResearchQueries,
  runResearchSample,
} from "./research/index";
