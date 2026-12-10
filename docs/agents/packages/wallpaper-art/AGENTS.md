# AGENTS.md — `wallpaper-art`

**Read [`skills/wallpaper-art`](../../../../.agents/skills/wallpaper-art/SKILL.md)
first.**

Catalog of QwkSearch homepage Imgur wallpapers plus list/filter/randomize helpers
and a Vite demo. Not a Worker; no network at import time — URLs point at Imgur.

## Rules

- **Classify from the file extension**, not from Imgur API probes. Videos are
  `mp4`/`webm`; everything else is a still (GIF included).
- **Titles and descriptions stay in the catalog.** Do not scrape Imgur at
  runtime for metadata in the published package.
- **Polar / polaroid are optional variant URLs**, not separate kinds. Leave
  `variants` omitted until real assets exist; do not invent Imgur ids.
- **Homepage behaviour constants** live in `HOMEPAGE_WALLPAPER_SETTINGS` and must
  stay aligned with `ChatHomepage` / `background-cache` when those change.
