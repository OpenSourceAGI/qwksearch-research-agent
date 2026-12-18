import type { AceMatchFailure } from "../types";
import { significantQueryTokens } from "./prompts";
import type { ResearchCheckedPrompt, ResearchSearchHit } from "./types";

/**
 * Apply a checked prompt to top search hits. Returns soft-match failures
 * (empty array = pass).
 */
export function matchResearchResults(
  hits: ResearchSearchHit[],
  query: string,
  checked: ResearchCheckedPrompt,
): AceMatchFailure[] {
  const failures: AceMatchFailure[] = [];

  if (hits.length < checked.minResults) {
    failures.push({
      field: "research.minResults",
      expected: `>= ${checked.minResults}`,
      actual: String(hits.length),
    });
  }

  if (checked.requireTitleAndUrl) {
    hits.forEach((hit, index) => {
      if (!hit.title?.trim()) {
        failures.push({
          field: `research.hit[${index}].title`,
          expected: "non-empty title",
          actual: hit.title || "(empty)",
        });
      }
      if (!hit.url?.trim()) {
        failures.push({
          field: `research.hit[${index}].url`,
          expected: "non-empty url",
          actual: hit.url || "(empty)",
        });
      }
    });
  }

  if (checked.minQueryTokenOverlap > 0) {
    const tokens = significantQueryTokens(query);
    if (tokens.length > 0) {
      let best = 0;
      for (const hit of hits) {
        const haystack = `${hit.title || ""} ${hit.content || ""}`.toLowerCase();
        const overlap = tokens.filter((t) => haystack.includes(t)).length;
        if (overlap > best) best = overlap;
      }
      if (best < checked.minQueryTokenOverlap) {
        failures.push({
          field: "research.minQueryTokenOverlap",
          expected: `>= ${checked.minQueryTokenOverlap} token(s) from [${tokens.slice(0, 8).join(", ")}]`,
          actual: `best overlap ${best}`,
        });
      }
    }
  }

  const urls = hits.map((h) => h.url || "").join("\n");
  const titles = hits.map((h) => h.title || "").join("\n");

  if (checked.resultUrlIncludes?.length) {
    for (const needle of checked.resultUrlIncludes) {
      if (!urls.toLowerCase().includes(needle.toLowerCase())) {
        failures.push({
          field: "research.resultUrlIncludes",
          expected: `some url includes "${needle}"`,
          actual: urls.slice(0, 240) || "(no urls)",
        });
      }
    }
  }

  if (checked.resultTitleIncludes?.length) {
    for (const needle of checked.resultTitleIncludes) {
      if (!titles.toLowerCase().includes(needle.toLowerCase())) {
        failures.push({
          field: "research.resultTitleIncludes",
          expected: `some title includes "${needle}"`,
          actual: titles.slice(0, 240) || "(no titles)",
        });
      }
    }
  }

  return failures;
}
