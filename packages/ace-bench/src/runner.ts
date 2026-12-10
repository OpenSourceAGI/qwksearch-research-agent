import { extractCite } from "extract-cite";
import { extractContentAndCite } from "extract-webpage/html-to-content/html-to-content";
import { isLiveMode, searchCites as defaultSearchCites } from "./cite-search";
import { readFixtureSource } from "./load-fixtures";
import { matchCite, matchCiteSearch, matchContent } from "./matchers";
import type {
  AceExtractedArticle,
  AceFixture,
  AceFixtureResult,
  AceRunnerOptions,
} from "./types";

function wordCount(html: string | undefined): number {
  if (!html) return 0;
  return html
    .replace(/<[^>]+>/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;
}

function buildCiteString(article: AceExtractedArticle, url: string): string {
  if (article.cite) return article.cite;
  const author = article.author_cite || article.author || article.source || "";
  const date = article.date ? `(${article.date}).` : "";
  const title = article.title ? ` ${article.title}.` : "";
  const source = article.source ? ` ${article.source}.` : "";
  return `${author} ${date}${title}${source} ${url}`.replace(/\s+/g, " ").trim();
}

/**
 * Offline / fixture extraction: run extract-webpage's HTML pipeline (and
 * extract-cite) against the stored snapshot. PDF fixtures use HTML that
 * mirrors `convertPDFToHTML` output; YouTube fixtures use transcript text
 * wrapped as a simple article document.
 */
export async function extractFromFixtureSource(
  fixture: AceFixture,
  source: string,
): Promise<AceExtractedArticle> {
  if (fixture.kind === "youtube") {
    const title = fixture.title;
    const html = `<!doctype html><html><head><title>${escapeHtml(title)}</title>
<meta property="og:site_name" content="YouTube">
<meta name="author" content="YouTube">
</head><body><article><h1>${escapeHtml(title)}</h1>
<p>${escapeHtml(source)}</p></article></body></html>`;
    const cited = extractContentAndCite(html, { url: fixture.url }) as AceExtractedArticle;
    return {
      ...cited,
      url: fixture.url,
      format: "youtube",
      cite: buildCiteString(cited, fixture.url),
      word_count: cited.word_count ?? wordCount(cited.html || source),
    };
  }

  const cited = extractContentAndCite(source, { url: fixture.url }) as AceExtractedArticle;
  // Strengthen cite when the HTML pipeline omits a formatted string.
  if (!cited.cite) {
    const meta = extractCite(source, { url: fixture.url }) as AceExtractedArticle;
    cited.title = cited.title || meta.title;
    cited.author = cited.author || meta.author;
    cited.author_cite = cited.author_cite || meta.author_cite;
    cited.author_short = cited.author_short || meta.author_short;
    cited.date = cited.date || meta.date;
    cited.source = cited.source || meta.source;
    cited.cite = buildCiteString({ ...meta, ...cited }, fixture.url);
  }
  return {
    ...cited,
    url: fixture.url,
    format: fixture.kind === "pdf" ? "pdf" : cited.format || "html",
    word_count: cited.word_count ?? wordCount(cited.html || source),
  };
}

/**
 * Live extraction via `extractContent(url)`. Dynamic import keeps fixture
 * mode free of network URL fetching code paths unless requested.
 */
export async function extractLive(fixture: AceFixture): Promise<AceExtractedArticle> {
  const { extractContent } = await import(
    "extract-webpage/url-to-content/url-to-content"
  );
  const result = (await extractContent(fixture.url, {
    timeout: 30,
    blockPrivateAddresses: true,
  })) as AceExtractedArticle;
  if (result?.error) {
    throw new Error(`Live extract failed for ${fixture.id}: ${result.error}`);
  }
  return {
    ...result,
    url: result.url || fixture.url,
    cite: result.cite || buildCiteString(result, fixture.url),
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Run one ACE-BENCH fixture and return soft-match failures. */
export async function runFixture(
  fixture: AceFixture,
  options: AceRunnerOptions = {},
): Promise<AceFixtureResult> {
  const live = isLiveMode(options.live);
  if (fixture.liveOnly && !live) {
    return {
      id: fixture.id,
      kind: fixture.kind,
      ok: true,
      mode: "fixture",
      failures: [],
    };
  }

  if (fixture.kind === "cite-search") {
    const search = options.searchCites ?? defaultSearchCites;
    const hits = await search({ fixture, live });
    const failures = matchCiteSearch(hits, fixture.expected.citeSearch);
    return {
      id: fixture.id,
      kind: fixture.kind,
      ok: failures.length === 0,
      mode: live ? "live" : "fixture",
      failures,
      searchHits: hits,
    };
  }

  const extract =
    options.extract ??
    (async ({ fixture: fx, source, live: isLive }) => {
      if (isLive) return extractLive(fx);
      if (!source) {
        throw new Error(`Fixture ${fx.id} is missing sourceFile for fixture mode`);
      }
      return extractFromFixtureSource(fx, source);
    });

  const source = live ? undefined : readFixtureSource(fixture);
  const extracted = await extract({ fixture, source, live });
  const failures = [
    ...matchCite(extracted, fixture.expected.cite),
    ...matchContent(extracted, fixture.expected.content),
  ];

  return {
    id: fixture.id,
    kind: fixture.kind,
    ok: failures.length === 0,
    mode: live ? "live" : "fixture",
    failures,
    extracted,
  };
}

/** Run many fixtures; does not throw on soft failures. */
export async function runFixtures(
  fixtures: AceFixture[],
  options: AceRunnerOptions = {},
): Promise<AceFixtureResult[]> {
  const results: AceFixtureResult[] = [];
  for (const fixture of fixtures) {
    results.push(await runFixture(fixture, options));
  }
  return results;
}
