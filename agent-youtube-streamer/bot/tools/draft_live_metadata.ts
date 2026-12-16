import { prompt } from "@grok/agent-sdk";
import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import {
  loadState,
  newId,
  saveState,
  YOUTUBE_LIVE_POLICY_REMINDER,
  type LivePrivacy,
} from "../lib/catalog";

export default defineTool({
  description: prompt`
    Draft YouTube Live stream title, description, privacy, tags, and an
    optional scheduled start. Does not create the live event on YouTube
    until credentials and an explicit go-live path exist. Always surfaces
    the pre-recorded content policy reminder.
  `,
  effect: "idempotent",
  inputSchema: z.object({
    title: z.string().min(1).max(100),
    description: z.string().max(5000).default(""),
    privacy: z.enum(["public", "unlisted", "private"]).default("unlisted"),
    scheduledStartTime: z
      .string()
      .optional()
      .describe("ISO-8601 start time with timezone, if scheduling ahead"),
    tags: z.array(z.string()).default([]),
    categoryId: z.string().optional().describe("YouTube category id if known"),
    playlistId: z.string().optional().describe("Catalog playlist to attach in the plan"),
  }),
  async execute(
    {
      title,
      description = "",
      privacy = "unlisted",
      scheduledStartTime,
      tags = [],
      categoryId,
      playlistId,
    },
    ctx,
  ) {
    const sessionId = ctx.session.id;
    const state = await loadState(ctx.host.kv, sessionId);

    if (playlistId && !state.playlists.some((p) => p.id === playlistId)) {
      return {
        ok: false as const,
        error: "playlistId not found. Call build_playlist first.",
        playlistId,
      };
    }

    if (scheduledStartTime) {
      const parsed = Date.parse(scheduledStartTime);
      if (Number.isNaN(parsed)) {
        return {
          ok: false as const,
          error: "scheduledStartTime must be a valid ISO-8601 timestamp.",
          scheduledStartTime,
        };
      }
    }

    const draft = {
      id: newId("live"),
      title,
      description,
      privacy: privacy as LivePrivacy,
      scheduledStartTime,
      tags,
      categoryId,
      playlistId,
      policyReminder: YOUTUBE_LIVE_POLICY_REMINDER,
      createdAt: new Date().toISOString(),
    };
    state.liveDrafts.push(draft);
    await saveState(ctx.host.kv, sessionId, state);

    return {
      ok: true as const,
      draft,
      youtubeStudioHint:
        "Create or update the live stream in YouTube Studio with this metadata, then copy the stream key into plan_go_live.",
      policyReminder: YOUTUBE_LIVE_POLICY_REMINDER,
    };
  },
});
