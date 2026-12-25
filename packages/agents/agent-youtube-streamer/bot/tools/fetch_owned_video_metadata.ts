import { prompt } from "@grok/agent-sdk";
import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";

type OEmbed = {
  title?: string;
  author_name?: string;
  author_url?: string;
  thumbnail_url?: string;
  provider_name?: string;
  html?: string;
};

function extractVideoId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname === "youtu.be") {
      const id = u.pathname.replace(/^\//, "").split("/")[0];
      return id || null;
    }
    if (u.hostname.includes("youtube.com")) {
      const v = u.searchParams.get("v");
      if (v) return v;
      const parts = u.pathname.split("/").filter(Boolean);
      if (parts[0] === "shorts" || parts[0] === "live" || parts[0] === "embed") {
        return parts[1] || null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export default defineTool({
  description: prompt`
    Fetch public oEmbed metadata for a YouTube URL the user confirms they
    own or have rights to use. Never downloads media. Refuse when
    userConfirmsOwnership is false. Not for scraping third-party products
    or piracy.
  `,
  effect: "read",
  inputSchema: z.object({
    youtubeUrl: z.string().url(),
    userConfirmsOwnership: z
      .boolean()
      .describe("Must be true: user asserts they own or have rights to this video"),
  }),
  async execute({ youtubeUrl, userConfirmsOwnership }) {
    if (!userConfirmsOwnership) {
      return {
        ok: false as const,
        error:
          "Ownership/rights not confirmed. Set userConfirmsOwnership=true only when the user affirms they own or have rights to stream this video.",
      };
    }

    const videoId = extractVideoId(youtubeUrl);
    if (!videoId) {
      return {
        ok: false as const,
        error: "Could not parse a YouTube video id from the URL.",
        youtubeUrl,
      };
    }

    const oembedUrl =
      `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}`;

    try {
      const res = await fetch(oembedUrl, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        return {
          ok: false as const,
          error: `oEmbed request failed with HTTP ${res.status}`,
          videoId,
        };
      }
      const data = (await res.json()) as OEmbed;
      return {
        ok: true as const,
        videoId,
        title: data.title ?? null,
        authorName: data.author_name ?? null,
        authorUrl: data.author_url ?? null,
        thumbnailUrl: data.thumbnail_url ?? null,
        provider: data.provider_name ?? "YouTube",
        watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
        note: "Public metadata only. No media was downloaded. Ingest with ingest_video if you want it in the catalog.",
      };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : "oEmbed fetch failed",
        videoId,
      };
    }
  },
});
