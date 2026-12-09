/**
 * ACE-BENCH — Article & Cite Extraction Benchmark.
 *
 * Vitest-friendly fixtures and runners for extract.js.org packages
 * (webpage, PDF, YouTube) plus QwkSearch cite search.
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
