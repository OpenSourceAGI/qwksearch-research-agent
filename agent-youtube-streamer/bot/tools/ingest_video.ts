import { prompt } from "@grok/agent-sdk";
import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { loadState, newId, saveState, type VideoSourceKind } from "../lib/catalog";

export default defineTool({
  description: prompt`
    Register a local path, uploaded file ref, or owned YouTube URL as a
    catalog video for playlist building. Does not download or re-encode.
    Prefer this before build_playlist.
  `,
  effect: "idempotent",
  inputSchema: z.object({
    title: z.string().min(1).describe("Human-readable clip title"),
    source: z.string().min(1).describe("Local path, upload ref, or YouTube URL the user owns"),
    sourceKind: z
      .enum(["local", "upload", "youtube_url"])
      .describe("Where the media lives"),
    durationSeconds: z.number().positive().optional(),
    format: z.string().optional().describe("Container/codec hint, e.g. mp4, webm"),
  }),
  async execute({ title, source, sourceKind, durationSeconds, format }, ctx) {
    const sessionId = ctx.session.id;
    const state = await loadState(ctx.host.kv, sessionId);
    const existing = state.videos.find(
      (v) => v.source === source && v.sourceKind === (sourceKind as VideoSourceKind),
    );
    if (existing) {
      return {
        video: existing,
        created: false,
        note: "Video already in catalog for this session.",
      };
    }

    const video = {
      id: newId("vid"),
      title,
      source,
      sourceKind: sourceKind as VideoSourceKind,
      durationSeconds,
      format,
      createdAt: new Date().toISOString(),
    };
    state.videos.push(video);
    await saveState(ctx.host.kv, sessionId, state);
    return { video, created: true, catalogSize: state.videos.length };
  },
});
