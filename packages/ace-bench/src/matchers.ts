import type {
  AceExpectedCite,
  AceExpectedCiteSearch,
  AceExpectedContent,
  AceExtractedArticle,
  AceCiteSearchHit,
  AceMatchFailure,
} from "./types";

function asText(...parts: Array<string | number | undefined | null>): string {
  return parts
    .filter((p) => p !== undefined && p !== null && String(p).length > 0)
    .map(String)
    .join(" ");
}

function includesAll(
  haystack: string,
  needles: string[] | undefined,
  field: string,
  failures: AceMatchFailure[],
): void {
  if (!needles?.length) return;
  const lower = haystack.toLowerCase();
  for (const needle of needles) {
    if (!lower.includes(needle.toLowerCase())) {
      failures.push({
        field,
        expected: `includes "${needle}"`,
        actual: haystack.slice(0, 240) || "(empty)",
      });
    }
  }
}

function excludesAll(
  haystack: string,
  needles: string[] | undefined,
  field: string,
  failures: AceMatchFailure[],
): void {
  if (!needles?.length) return;
  const lower = haystack.toLowerCase();
  for (const needle of needles) {
    if (lower.includes(needle.toLowerCase())) {
      failures.push({
        field,
        expected: `excludes "${needle}"`,
        actual: haystack.slice(0, 240),
      });
    }
  }
}

/** Match citation metadata fields against soft substring expectations. */
export function matchCite(
  extracted: AceExtractedArticle,
  expected: AceExpectedCite | undefined,
): AceMatchFailure[] {
  if (!expected) return [];
  const failures: AceMatchFailure[] = [];
  includesAll(asText(extracted.title), expected.titleIncludes, "title", failures);
  includesAll(
    asText(extracted.author, extracted.author_cite, extracted.author_short),
    expected.authorIncludes,
    "author",
    failures,
  );
  includesAll(asText(extracted.date), expected.dateIncludes, "date", failures);
  includesAll(asText(extracted.source), expected.sourceIncludes, "source", failures);
  includesAll(asText(extracted.cite), expected.citeIncludes, "cite", failures);
  return failures;
}

/** Match extracted HTML/text body against content expectations. */
export function matchContent(
  extracted: AceExtractedArticle,
  expected: AceExpectedContent | undefined,
): AceMatchFailure[] {
  if (!expected) return [];
  const failures: AceMatchFailure[] = [];
  const html = asText(extracted.html);
  includesAll(html, expected.contains, "content.contains", failures);
  excludesAll(html, expected.notContains, "content.notContains", failures);
  if (typeof expected.minWordCount === "number") {
    const words =
      typeof extracted.word_count === "number"
        ? extracted.word_count
        : html.split(/\s+/).filter(Boolean).length;
    if (words < expected.minWordCount) {
      failures.push({
        field: "content.minWordCount",
        expected: `>= ${expected.minWordCount}`,
        actual: String(words),
      });
    }
  }
  return failures;
}

/** Match QwkSearch cite-search hits against URL/title expectations. */
export function matchCiteSearch(
  hits: AceCiteSearchHit[],
  expected: AceExpectedCiteSearch | undefined,
): AceMatchFailure[] {
  if (!expected) return [];
  const failures: AceMatchFailure[] = [];
  const min = expected.minResults ?? 1;
  if (hits.length < min) {
    failures.push({
      field: "citeSearch.minResults",
      expected: `>= ${min}`,
      actual: String(hits.length),
    });
  }

  const urls = hits.map((h) => h.url || "").join("\n");
  const titles = hits.map((h) => h.title || "").join("\n");

  if (expected.resultUrlIncludes?.length) {
    for (const needle of expected.resultUrlIncludes) {
      if (!urls.toLowerCase().includes(needle.toLowerCase())) {
        failures.push({
          field: "citeSearch.resultUrlIncludes",
          expected: `some url includes "${needle}"`,
          actual: urls.slice(0, 240) || "(no urls)",
        });
      }
    }
  }

  if (expected.resultTitleIncludes?.length) {
    for (const needle of expected.resultTitleIncludes) {
      if (!titles.toLowerCase().includes(needle.toLowerCase())) {
        failures.push({
          field: "citeSearch.resultTitleIncludes",
          expected: `some title includes "${needle}"`,
          actual: titles.slice(0, 240) || "(no titles)",
        });
      }
    }
  }

  return failures;
}
