import { useCallback, useMemo, useState } from 'react';
import {
  HOMEPAGE_WALLPAPER_SETTINGS,
  WallpaperStage,
  countWallpapers,
  listWallpapers,
  randomWallpaper,
} from 'wallpaper-art';

const STATS = countWallpapers();

export default function App() {
  const [kind, setKind] = useState('all');
  const [enabled, setEnabled] = useState(true);
  const [opacity, setOpacity] = useState(HOMEPAGE_WALLPAPER_SETTINGS.opacity);
  const [intervalMs, setIntervalMs] = useState(
    HOMEPAGE_WALLPAPER_SETTINGS.rotationIntervalMs,
  );
  const [fadeMs, setFadeMs] = useState(HOMEPAGE_WALLPAPER_SETTINGS.fadeDurationMs);
  const [autoRotate, setAutoRotate] = useState(true);
  const [frame, setFrame] = useState('none');
  const [wallpaper, setWallpaper] = useState(() => randomWallpaper());

  const filter = useMemo(() => {
    if (kind === 'still') return { kind: 'still' };
    if (kind === 'video') return { kind: 'video' };
    if (kind === 'polar') return { variant: 'polar' };
    if (kind === 'polaroid') return { variant: 'polaroid' };
    return undefined;
  }, [kind]);

  const pool = useMemo(() => listWallpapers(filter), [filter]);

  const randomize = useCallback(() => {
    const next = randomWallpaper(filter, wallpaper?.id);
    if (next) setWallpaper(next);
  }, [filter, wallpaper?.id]);

  return (
    <div className="page">
      {enabled && wallpaper && (
        <WallpaperStage
          className="stage"
          wallpaper={wallpaper}
          filter={filter}
          opacity={opacity}
          autoRotate={autoRotate}
          rotationIntervalMs={intervalMs}
          fadeDurationMs={fadeMs}
          frame={frame}
          onChange={setWallpaper}
        />
      )}

      <aside className="panel">
        <header>
          <p className="eyebrow">wallpaper-art</p>
          <h1>QwkSearch wallpapers</h1>
          <p className="lede">
            {STATS.total} Imgur assets from the homepage — {STATS.stills} stills
            ({STATS.gifs} GIF), {STATS.videos} videos. Polar / polaroid filters
            are ready ({STATS.withPolar + STATS.withPolaroid} framed variants
            today).
          </p>
        </header>

        <div className="controls">
          <label className="row">
            <span>Show background</span>
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
            />
          </label>

          <label className="row">
            <span>Filter</span>
            <select value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="all">All ({STATS.total})</option>
              <option value="still">Stills ({STATS.stills})</option>
              <option value="video">Videos ({STATS.videos})</option>
              <option value="polar">Polar variants ({STATS.withPolar})</option>
              <option value="polaroid">Polaroid variants ({STATS.withPolaroid})</option>
            </select>
          </label>

          <label className="row">
            <span>Opacity ({Math.round(opacity * 100)}%)</span>
            <input
              type="range"
              min="0.05"
              max="1"
              step="0.05"
              value={opacity}
              onChange={(e) => setOpacity(Number(e.target.value))}
            />
          </label>

          <label className="row">
            <span>Rotate every ({intervalMs / 1000}s)</span>
            <input
              type="range"
              min="5000"
              max="60000"
              step="1000"
              value={intervalMs}
              onChange={(e) => setIntervalMs(Number(e.target.value))}
            />
          </label>

          <label className="row">
            <span>Fade ({fadeMs}ms)</span>
            <input
              type="range"
              min="0"
              max="3000"
              step="100"
              value={fadeMs}
              onChange={(e) => setFadeMs(Number(e.target.value))}
            />
          </label>

          <label className="row">
            <span>Auto-rotate</span>
            <input
              type="checkbox"
              checked={autoRotate}
              onChange={(e) => setAutoRotate(e.target.checked)}
            />
          </label>

          <label className="row">
            <span>Frame</span>
            <select value={frame} onChange={(e) => setFrame(e.target.value)}>
              <option value="none">None (homepage)</option>
              <option value="polaroid">Polaroid</option>
            </select>
          </label>

          <div className="actions">
            <button type="button" onClick={randomize} disabled={!pool.length}>
              Randomize
            </button>
            <button
              type="button"
              className="ghost"
              onClick={() => {
                setOpacity(HOMEPAGE_WALLPAPER_SETTINGS.opacity);
                setIntervalMs(HOMEPAGE_WALLPAPER_SETTINGS.rotationIntervalMs);
                setFadeMs(HOMEPAGE_WALLPAPER_SETTINGS.fadeDurationMs);
                setAutoRotate(true);
                setFrame('none');
                setKind('all');
                setEnabled(true);
              }}
            >
              Reset to homepage
            </button>
          </div>
        </div>

        {wallpaper && (
          <article className="meta">
            <h2>{wallpaper.title}</h2>
            <p>{wallpaper.description}</p>
            <dl>
              <div>
                <dt>Kind</dt>
                <dd>
                  {wallpaper.kind}
                  {wallpaper.animated ? ' · animated' : ''}
                </dd>
              </div>
              <div>
                <dt>Format</dt>
                <dd>{wallpaper.format}</dd>
              </div>
              <div>
                <dt>Imgur</dt>
                <dd>
                  <a href={wallpaper.url} target="_blank" rel="noreferrer">
                    {wallpaper.file}
                  </a>
                </dd>
              </div>
              <div>
                <dt>Pool</dt>
                <dd>{pool.length} matching</dd>
              </div>
            </dl>
          </article>
        )}

        {!pool.length && (
          <p className="empty">
            No wallpapers match this filter. Polar / polaroid framed assets are
            not in the homepage set yet — the API still exposes the filters.
          </p>
        )}

        <footer>
          <p>
            Defaults mirror <code>showBackgroundArt</code>, opacity 30%, 20s
            rotation, 1s crossfade, and a 10-piece cache on qwksearch.com.
          </p>
        </footer>
      </aside>
    </div>
  );
}
