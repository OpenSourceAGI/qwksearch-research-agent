---
description: Use when planning a 24/7 pre-recorded YouTube Live loop, checking Live policy warnings, or explaining the ingest → playlist → metadata → ffmpeg RTMP dry-run flow.
---

# YouTube Live loop checklist

1. Confirm the user owns or has rights to every clip.
2. Call `ingest_video` once per clip (local path, upload ref, or owned URL).
3. Call `build_playlist` with `loop=true` in the intended order.
4. Call `draft_live_metadata` (prefer `unlisted` until they are ready).
5. Remind them: YouTube may restrict pre-recorded / continuous loops; they
   must read current YouTube Live Streaming and Community Guidelines.
6. Call `plan_go_live` with `dryRun=true`. Hand them the ffmpeg plan to run
   on their own encoder host with a stream key from YouTube Studio.
7. Do not claim multi-platform CDN, billing, or monetization calculators.

Optional: `fetch_owned_video_metadata` only after they affirm ownership.
