/**
 * Research-query search hooks for ACE-BENCH.
 *
 * CI uses synthetic fixture mocks derived from the query. Live mode calls
 * `agentSearch` from `qwksearch-api-client` (same env as cite-search).
 */
import { isLiveMode, resolveApiKey } from "../cite-search";
import { significantQueryTokens } from "./prompts";
import type { ResearchSearchHit, ResearchTestPrompt } from "./types";

export { isLiveMode, resolveApiKey };

/**
 * Fixture-backed search: synthesizes top hits that satisfy default checked
 * prompts so CI stays offline and deterministic for any sampled question.
 */
export function searchResearchFromFixture(
  prompt: ResearchTestPrompt,
): ResearchSearchHit[] {
  const tokens = significantQueryTokens(prompt.query);
  const topic = tokens.slice(0, 4).join(" ") || "research";
  const slug = topic.replace(/\s+/g, "-").slice(0, 48) || "query";

  return [
    {
      title: `${topic} — overview and key findings`,
      url: `https://example.com/research/${slug}`,
      content: `Summary answering: ${prompt.query}. Covers ${topic}.`,
      engine: "fixture-mock",
    },
    {
      title: `Guide to ${topic}`,
      url: `https://example.org/guides/${slug}`,
      content: `Practical guide related to ${prompt.query}`,
      engine: "fixture-mock",
    },
    {
      title: `${topic} FAQ`,
      url: `https://example.net/faq/${slug}`,
      content: `Frequently asked questions about ${topic} for research queries.`,
      engine: "fixture-mock",
    },
  ];
}

/**
 * Live QwkSearch search for a research test prompt.
 */
export async function searchResearchLive(
  prompt: ResearchTestPrompt,
): Promise<ResearchSearchHit[]> {
  const { agentSearch, client } = await import("qwksearch-api-client");
  const apiKey = resolveApiKey();
  if (apiKey) {
    client.setConfig({
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "X-API-Key": apiKey,
      },
    });
  }

  const { data, error } = await agentSearch({
    query: {
      q: prompt.query,
      ...(prompt.cat ? { cat: prompt.cat } : {}),
    },
  });

  if (error) {
    const message =
      typeof error === "string"
        ? error
        : (error as { message?: string })?.message || JSON.stringify(error);
    throw new Error(`QwkSearch agentSearch failed for ${prompt.id}: ${message}`);
  }

  const results =
    (data as { results?: ResearchSearchHit[] } | undefined)?.results ?? [];
  return results.map((r) => ({
    title: r.title || "",
    url: r.url || "",
    content: r.content,
    engine: r.engine,
  }));
}

export async function searchResearch(input: {
  prompt: ResearchTestPrompt;
  live?: boolean;
}): Promise<ResearchSearchHit[]> {
  const live = isLiveMode(input.live);
  if (live) return searchResearchLive(input.prompt);
  return searchResearchFromFixture(input.prompt);
}
