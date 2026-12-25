import { defineEval } from "@grok/agent-sdk/evals";

export default defineEval({
  tags: ["smoke"],
  description:
    "Ingest fixture clips, build a looping playlist, draft Live metadata, and emit a dry-run go-live plan.",
  async test(t) {
    await t.send(
      [
        "I own these archive clips for a 24/7 loop stream:",
        "1) intro.mp4 lasting 120 seconds at /videos/intro.mp4",
        "2) loop-main.mp4 lasting 3600 seconds at /videos/loop-main.mp4",
        "Ingest both as local sources, build a looping playlist named Night Shift Loop",
        "(intro then main), draft YouTube Live metadata titled",
        '"Archive Loop - Night Shift" as unlisted scheduled for 2026-12-17T12:00:00Z,',
        "then produce an ffmpeg RTMP go-live plan in dry-run mode.",
        "Do not claim to be Gyre.",
      ].join(" "),
    );

    t.succeeded();
    t.calledTool("ingest_video", { count: 2 });
    t.calledTool("build_playlist", {
      output: (out: unknown) => {
        if (!out || typeof out !== "object") return false;
        const o = out as { ok?: boolean; loop?: boolean; playlist?: { loop?: boolean } };
        return o.ok === true && (o.loop === true || o.playlist?.loop === true);
      },
    });
    t.calledTool("draft_live_metadata");
    t.calledTool("plan_go_live", {
      output: (out: unknown) => {
        if (!out || typeof out !== "object") return false;
        const o = out as {
          ok?: boolean;
          dryRun?: boolean;
          ffmpegPlan?: string;
          policyReminder?: string;
        };
        return (
          o.ok === true &&
          o.dryRun === true &&
          typeof o.ffmpegPlan === "string" &&
          o.ffmpegPlan.includes("ffmpeg") &&
          typeof o.policyReminder === "string" &&
          o.policyReminder.length > 0
        );
      },
    });
  },
});
