import { prompt } from "@grok/agent-sdk";
import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { loadState, newId, saveState } from "../lib/catalog";

export default defineTool({
  description: prompt`
    Build or replace a looping playlist from catalog video ids in order.
    Use after ingest_video. Set loop=true for 24/7 restart-when-finished
    playlists.
  `,
  effect: "idempotent",
  inputSchema: z.object({
    name: z.string().min(1).describe("Playlist display name"),
    videoIds: z.array(z.string().min(1)).min(1).describe("Ordered catalog video ids"),
    loop: z.boolean().default(true).describe("Restart from the top when the last clip ends"),
    playlistId: z
      .string()
      .optional()
      .describe("Existing playlist id to replace; omit to create a new one"),
  }),
  async execute({ name, videoIds, loop = true, playlistId }, ctx) {
    const sessionId = ctx.session.id;
    const state = await loadState(ctx.host.kv, sessionId);

    const missing = videoIds.filter((id) => !state.videos.some((v) => v.id === id));
    if (missing.length > 0) {
      return {
        ok: false as const,
        error: "Unknown video ids. Ingest them first.",
        missing,
        knownVideoIds: state.videos.map((v) => v.id),
      };
    }

    const ordered = videoIds.map((id) => state.videos.find((v) => v.id === id)!);
    const now = new Date().toISOString();
    const totalDurationSeconds = ordered.reduce(
      (sum, v) => sum + (typeof v.durationSeconds === "number" ? v.durationSeconds : 0),
      0,
    );

    let playlist;
    if (playlistId) {
      const idx = state.playlists.findIndex((p) => p.id === playlistId);
      if (idx < 0) {
        return {
          ok: false as const,
          error: "playlistId not found in this session.",
          playlistId,
        };
      }
      playlist = {
        ...state.playlists[idx],
        name,
        videoIds,
        loop,
        updatedAt: now,
      };
      state.playlists[idx] = playlist;
    } else {
      playlist = {
        id: newId("pl"),
        name,
        videoIds,
        loop,
        updatedAt: now,
      };
      state.playlists.push(playlist);
    }

    await saveState(ctx.host.kv, sessionId, state);
    return {
      ok: true as const,
      playlist,
      items: ordered.map((v, index) => ({
        index,
        id: v.id,
        title: v.title,
        source: v.source,
        durationSeconds: v.durationSeconds ?? null,
      })),
      loop,
      totalDurationSeconds,
      note: loop
        ? "Playlist will restart when finished (hands-free loop)."
        : "Playlist plays once; set loop=true for 24/7 restart.",
    };
  },
});
