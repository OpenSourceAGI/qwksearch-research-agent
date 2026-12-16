import { prompt } from "@grok/agent-sdk";
import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { loadState, YOUTUBE_LIVE_POLICY_REMINDER } from "../lib/catalog";

const DEFAULT_RTMP = "rtmp://a.rtmp.youtube.com/live2";

export default defineTool({
  description: prompt`
    Emit an ffmpeg/RTMP go-live command plan for a catalog playlist.
    Default is dry-run: never starts a real encoder. When
    YOUTUBE_STREAM_KEY (or an explicit streamKey) is present, still only
    dry-runs unless dryRun=false AND the session is not an eval — and
    even then only reports that a bounded start was requested, without
    spawning long-running processes in v1.
  `,
  effect: "idempotent",
  inputSchema: z.object({
    playlistId: z.string().min(1),
    liveDraftId: z.string().optional(),
    rtmpUrl: z.string().default(DEFAULT_RTMP),
    streamKey: z
      .string()
      .optional()
      .describe("YouTube stream key; prefer env YOUTUBE_STREAM_KEY over pasting in chat"),
    dryRun: z.boolean().default(true),
    videoBitrate: z.string().default("4500k"),
    audioBitrate: z.string().default("160k"),
    resolution: z.string().default("1920x1080"),
    fps: z.number().int().positive().default(30),
  }),
  async execute(
    {
      playlistId,
      liveDraftId,
      rtmpUrl = DEFAULT_RTMP,
      streamKey,
      dryRun = true,
      videoBitrate = "4500k",
      audioBitrate = "160k",
      resolution = "1920x1080",
      fps = 30,
    },
    ctx,
  ) {
    const state = await loadState(ctx.host.kv, ctx.session.id);
    const playlist = state.playlists.find((p) => p.id === playlistId);
    if (!playlist) {
      return {
        ok: false as const,
        error: "playlistId not found. Call build_playlist first.",
        playlistId,
      };
    }

    const items = playlist.videoIds.map((id) => state.videos.find((v) => v.id === id));
    if (items.some((v) => !v)) {
      return {
        ok: false as const,
        error: "Playlist references missing videos. Re-ingest or rebuild.",
        playlistId,
      };
    }

    const draft = liveDraftId
      ? state.liveDrafts.find((d) => d.id === liveDraftId)
      : state.liveDrafts.filter((d) => d.playlistId === playlistId).at(-1);

    const envKey = typeof process.env.YOUTUBE_STREAM_KEY === "string"
      ? process.env.YOUTUBE_STREAM_KEY.trim()
      : "";
    const resolvedKey = (streamKey?.trim() || envKey) || null;
    const keySource = streamKey?.trim()
      ? "input"
      : envKey
        ? "env:YOUTUBE_STREAM_KEY"
        : "missing";

    const concatList = items
      .map((v) => `file '${String(v!.source).replace(/'/g, "'\\''")}'`)
      .join("\n");

    const destination = resolvedKey
      ? `${rtmpUrl.replace(/\/$/, "")}/${resolvedKey}`
      : `${rtmpUrl.replace(/\/$/, "")}/<STREAM_KEY>`;

    const ffmpegPlan = [
      "# 1) Write a concat demuxer list (paths must be on the encoder host)",
      "cat > /tmp/streamer-playlist.txt <<'EOF'",
      concatList,
      "EOF",
      "",
      "# 2) Loop the concat list into YouTube RTMP",
      [
        "ffmpeg -re",
        playlist.loop ? "-stream_loop -1" : "",
        "-f concat -safe 0 -i /tmp/streamer-playlist.txt",
        `-s ${resolution} -r ${fps}`,
        `-c:v libx264 -preset veryfast -b:v ${videoBitrate} -pix_fmt yuv420p`,
        `-c:a aac -b:a ${audioBitrate} -ar 44100`,
        `-f flv "${destination}"`,
      ]
        .filter(Boolean)
        .join(" "),
    ].join("\n");

    const isEval = ctx.session.purpose === "eval";
    const credentialsPresent = Boolean(resolvedKey);
    const wouldStart = !dryRun && credentialsPresent && !isEval;

    return {
      ok: true as const,
      dryRun: dryRun || isEval || !credentialsPresent,
      wouldStart,
      credentialsPresent,
      keySource,
      playlist: {
        id: playlist.id,
        name: playlist.name,
        loop: playlist.loop,
        itemCount: items.length,
        sources: items.map((v) => v!.source),
      },
      liveDraft: draft
        ? { id: draft.id, title: draft.title, privacy: draft.privacy, scheduledStartTime: draft.scheduledStartTime }
        : null,
      rtmpUrl,
      encoding: { videoBitrate, audioBitrate, resolution, fps },
      ffmpegPlan,
      notes: [
        dryRun || !credentialsPresent
          ? "Dry-run only: no encoder process was started."
          : isEval
            ? "Eval session: encoder start suppressed."
            : "v1 does not spawn a long-running ffmpeg; run the plan on your encoder host.",
        "Keep stream keys out of chat logs when possible; set YOUTUBE_STREAM_KEY in the environment.",
        YOUTUBE_LIVE_POLICY_REMINDER,
      ],
      policyReminder: YOUTUBE_LIVE_POLICY_REMINDER,
    };
  },
});
