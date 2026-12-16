/**
 * @fileoverview Engine adapter for Octen Web Search (`POST https://api.octen.ai/search`).
 * Returns [] when no API key is configured so the fan-out degrades gracefully.
 */
import { EngineFunction } from "../../types/search-engine-interface";
import { isOctenConfigured, searchOcten } from "../../search/octen";

export const octen: EngineFunction = async (
  query: string,
  page: number | undefined,
) => {
  if (!isOctenConfigured()) return [];

  const count = Math.min(20, Math.max(5, (page || 1) * 10));

  try {
    const { results } = await searchOcten(query, { count });
    return results.map((r) => ({
      title: r.title,
      url: r.url,
      content: r.content,
      engine: "octen",
      author: r.authors,
      publishedDate: r.publishedDate,
    }));
  } catch (error) {
    console.error("Octen engine adapter error:", error);
    return [];
  }
};
