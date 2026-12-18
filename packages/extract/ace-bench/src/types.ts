/**
 * ACE-BENCH fixture schema — Article & Cite Extraction Benchmark.
 *
 * Fixtures are deterministic for CI (embedded HTML / transcript / mock search
 * results). Set `ACE_BENCH_LIVE=1` to exercise live URLs and the QwkSearch API.
 */

export type AceKind = "web" | "pdf" | "youtube" | "cite-search";

export interface AceExpectedCite {
  /** Substrings that must appear in the extracted title. */
  titleIncludes?: string[];
  /** Substrings that must appear in author / author_cite / author_short. */
  authorIncludes?: string[];
  /** Substrings that must appear in the extracted date (e.g. "2024"). */
  dateIncludes?: string[];
  /** Substrings that must appear in source / publisher. */
  sourceIncludes?: string[];
  /** Substrings that must appear in the APA-style `cite` string. */
  citeIncludes?: string[];
}

export interface AceExpectedContent {
  contains?: string[];
  notContains?: string[];
  minWordCount?: number;
}

export interface AceCiteSearchHit {
  title: string;
  url: string;
  content?: string;
  engine?: string;
}

export interface AceExpectedCiteSearch {
  /** Query sent to QwkSearch `agentSearch` (or the fixture mock). */
  query: string;
  /** Optional category forwarded to the live API. */
  cat?: string;
  /** Substrings that at least one result URL must include. */
  resultUrlIncludes?: string[];
  /** Substrings that at least one result title must include. */
  resultTitleIncludes?: string[];
  minResults?: number;
  /** Fixture-backed search hits used when not in live mode. */
  mockResults: AceCiteSearchHit[];
}

export interface AceFixture {
  id: string;
  kind: AceKind;
  /** Canonical public URL this fixture represents. */
  url: string;
  /** Short human label for reports and docs. */
  title: string;
  tags?: string[];
  /**
   * Path relative to `src/fixtures/sources/` with the offline snapshot
   * (HTML for web/pdf, plain transcript text for youtube).
   */
  sourceFile?: string;
  expected: {
    cite?: AceExpectedCite;
    content?: AceExpectedContent;
    citeSearch?: AceExpectedCiteSearch;
  };
  /** Skip unless `ACE_BENCH_LIVE=1`. */
  liveOnly?: boolean;
}

export interface AceExtractedArticle {
  title?: string;
  author?: string;
  author_cite?: string;
  author_short?: string;
  author_type?: string | number;
  date?: string;
  source?: string;
  cite?: string;
  html?: string;
  url?: string;
  word_count?: number;
  format?: string;
  error?: string | number;
}

export interface AceMatchFailure {
  field: string;
  expected: string;
  actual: string;
}

export interface AceFixtureResult {
  id: string;
  kind: AceKind;
  ok: boolean;
  mode: "fixture" | "live";
  failures: AceMatchFailure[];
  extracted?: AceExtractedArticle;
  searchHits?: AceCiteSearchHit[];
}

export interface AceRunnerOptions {
  /** Force live network / API. Defaults to `ACE_BENCH_LIVE=1`. */
  live?: boolean;
  /** Override article extraction (tests inject fakes). */
  extract?: (input: {
    fixture: AceFixture;
    source?: string;
    live: boolean;
  }) => Promise<AceExtractedArticle>;
  /** Override cite search (tests inject fakes). */
  searchCites?: (input: {
    fixture: AceFixture;
    live: boolean;
  }) => Promise<AceCiteSearchHit[]>;
}
