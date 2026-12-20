/**
 * QwkSearch cite-search hooks for ACE-BENCH.
 *
 * CI uses fixture `mockResults`. Live mode calls `agentSearch` from
 * `qwksearch-api-client` against the configured QwkSearch base URL.
 *
 * Env:
 * - `ACE_BENCH_LIVE=1` — hit the live API
 * - `QWKSEARCH_API_KEY` or `ACE_BENCH_API_KEY` — bearer / X-API-Key when required
 * - `NEXT_PUBLIC_BASE_URL` — override API origin (client appends `/api`)
 */
import type { AceCiteSearchHit, AceFixture } from "./types";

export function isLiveMode(explicit?: boolean): boolean {
  if (typeof explicit === "boolean") return explicit;
  return process.env.ACE_BENCH_LIVE === "1" || process.env.ACE_BENCH_LIVE === "true";
}

export function resolveApiKey(): string | undefined {
  return (
    process.env.ACE_BENCH_API_KEY ||
    process.env.QWKSEARCH_API_KEY ||
    process.env.OPENSOURCEAGI_API_KEY ||
    undefined
  );
}

/** Fixture-backed search: returns the catalogued mock hits. */
export function searchCitesFromFixture(fixture: AceFixture): AceCiteSearchHit[] {
  const expected = fixture.expected.citeSearch;
  if (!expected) {
    throw new Error(`Fixture ${fixture.id} has no expected.citeSearch`);
  }
  return expected.mockResults.map((hit) => ({ ...hit }));
}

/**
 * Live QwkSearch search. Dynamically imports the generated client so fixture
 * mode never needs network packages beyond install.
 */
export async function searchCitesLive(fixture: AceFixture): Promise<AceCiteSearchHit[]> {
  const expected = fixture.expected.citeSearch;
  if (!expected) {
    throw new Error(`Fixture ${fixture.id} has no expected.citeSearch`);
  }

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
      q: expected.query,
      ...(expected.cat ? { cat: expected.cat } : {}),
    },
  });

  if (error) {
    const message =
      typeof error === "string"
        ? error
        : (error as { message?: string })?.message || JSON.stringify(error);
    throw new Error(`QwkSearch agentSearch failed for ${fixture.id}: ${message}`);
  }

  const results = (data as { results?: AceCiteSearchHit[] } | undefined)?.results ?? [];
  return results.map((r) => ({
    title: r.title || "",
    url: r.url || "",
    content: r.content,
    engine: r.engine,
  }));
}

export async function searchCites(input: {
  fixture: AceFixture;
  live?: boolean;
}): Promise<AceCiteSearchHit[]> {
  const live = isLiveMode(input.live);
  if (live) return searchCitesLive(input.fixture);
  return searchCitesFromFixture(input.fixture);
}
