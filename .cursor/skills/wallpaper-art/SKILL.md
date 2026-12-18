---
name: wallpaper-art
description: Guide to wallpaper-art (packages/widgets/wallpaper-art) — the QwkSearch homepage Imgur wallpaper catalog (stills, GIFs, videos), list/filter/randomize helpers including polar/polaroid variants, homepage-matching rotation defaults, the WallpaperStage React preview, and the Vite demo. Use when adding or classifying homepage backgrounds, wiring a wallpaper picker, or changing how backgrounds are randomized.
---

# Working With wallpaper-art

`packages/widgets/wallpaper-art`. Pure catalog + helpers; optional React `WallpaperStage`.
Source of the asset list is the homepage Imgur set historically kept in
`research-agent-ui` `background-art.ts`.

## The model

- `Wallpaper` — `id` (Imgur), `file`, `url`, `kind` (`still` | `video`),
  `format`, `animated`, `title`, `description`, optional `variants`.
- Videos are `.mp4` / `.webm`. Stills are `.png` / `.jpeg` / `.gif` (GIF counts
  as still + animated, matching the homepage `<img>` path).
- `variants.polar` / `variants.polaroid` — related framed URLs when published.
  The current homepage set has **none**; filters still work and return `[]`.

## Which call to reach for

| Need | Call |
| --- | --- |
| Full catalog | `WALLPAPERS` / `WALLPAPER_URLS` |
| Filter | `listWallpapers({ kind, format, animated, variant, ids, excludeIds })` |
| Stills / videos / polars | `listStills`, `listVideos`, `listPolars` |
| Random pick | `randomWallpaper`, `randomStill`, `randomVideo` |
| Homepage knobs | `HOMEPAGE_WALLPAPER_SETTINGS` |
| On-screen stage | `WallpaperStage` from `wallpaper-art` or `wallpaper-art/react` |

## Demo

`bun run demo:dev` under the package (Vite app in `demo/`). Mirrors homepage
opacity (30%), 20s rotation, 1s crossfade, and `showBackgroundArt`.

## Recipes

**Add a wallpaper.** Append to `RAW` in `src/catalog.ts` with `file`, `title`,
`description`, and optional `variants`. Keep the Imgur file on `i.imgur.com`.

**Add a polaroid / polar variant.** Set `variants: { polaroid: 'https://i.imgur.com/…' }`
on the entry. `listPolars('polaroid')` and the demo filter light up automatically.

**Keep homepage in sync.** If `research-agent-ui` still owns a local URL list,
update both or point the homepage at `WALLPAPER_URLS` from this package.

## Troubleshooting

| Symptom | Cause → fix |
| --- | --- |
| `listPolars()` is empty | No framed variants in the catalog yet — expected until URLs are added. |
| Video plays as a broken image | Use `isVideoWallpaper` / `kind === 'video'` and render `<video>`, not `<img>`. |
| Demo shows stale code | Demo aliases `wallpaper-art` → `../src`; restart Vite after structural export changes. |
| Random always returns the same piece | Pass `exclude` (current id) as the homepage rotation does. |
