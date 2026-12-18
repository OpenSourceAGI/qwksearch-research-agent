# wallpaper-art

<!-- skills:install:start -->
**🤖 Agent skill** — `npx skills@latest add https://github.com/OpenSourceAGI/qwksearch-research-agent --skill wallpaper-art` ([what it covers](../../.cursor/skills/wallpaper-art/SKILL.md))
<!-- skills:install:end -->

Catalog and helpers for the **QwkSearch homepage** Imgur wallpapers (stills, GIFs, and looping videos). Parsed from the assets used as the animated/static background on [qwksearch.com](https://qwksearch.com).

## Install

```bash
bun add wallpaper-art
```

## Catalog

```ts
import {
  WALLPAPERS,
  WALLPAPER_URLS,
  countWallpapers,
  listStills,
  listVideos,
  listPolars,
  randomWallpaper,
} from 'wallpaper-art';

countWallpapers();
// { total: 53, stills: 50, videos: 3, gifs: 1, withPolar: 0, withPolaroid: 0 }

randomWallpaper({ kind: 'video' });
listStills();
listVideos();
listPolars('polaroid'); // empty until framed variants are published
```

Each entry has `id`, `file`, `url`, `kind` (`still` | `video`), `format`, `animated`, `title`, `description`, and optional `variants.polar` / `variants.polaroid`.

## Homepage-matching defaults

```ts
import { HOMEPAGE_WALLPAPER_SETTINGS } from 'wallpaper-art';

// opacity 0.3 · rotate every 20s · 1s crossfade · cache 10 pieces
```

## React stage

```tsx
import { WallpaperStage } from 'wallpaper-art';

<WallpaperStage autoRotate filter={{ kind: 'still' }} opacity={0.3} />
```

## Demo

```bash
cd packages/widgets/wallpaper-art && bun run demo:dev
```

Controls: filter stills / videos / polar variants, opacity, rotation interval, fade, polaroid frame, and **Reset to homepage**.

## License

`rights.institute/PROSPER`
