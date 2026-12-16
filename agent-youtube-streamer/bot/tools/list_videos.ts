import { prompt } from "@grok/agent-sdk";
import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { loadState } from "../lib/catalog";

export default defineTool({
  description: prompt`
    List video refs already ingested in this session catalog, plus any
    playlists and live drafts. Use after ingest_video or when the user
    asks what is queued.
  `,
  effect: "read",
  inputSchema: z.object({}).optional(),
  async execute(_input, ctx) {
    const state = await loadState(ctx.host.kv, ctx.session.id);
    return {
      videos: state.videos,
      playlists: state.playlists,
      liveDrafts: state.liveDrafts,
      counts: {
        videos: state.videos.length,
        playlists: state.playlists.length,
        liveDrafts: state.liveDrafts.length,
      },
    };
  },
});
