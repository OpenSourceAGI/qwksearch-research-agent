/**
 * @fileoverview Full-bleed wallpaper stage with homepage-style opacity,
 * crossfade, and optional auto-rotation.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  isVideoWallpaper,
  listWallpapers,
  randomWallpaper,
} from '../api';
import { HOMEPAGE_WALLPAPER_SETTINGS } from '../defaults';
import type { Wallpaper, WallpaperFilter } from '../types';

export interface WallpaperStageProps {
  /** Explicit wallpaper; when omitted the stage randomizes from `filter`. */
  wallpaper?: Wallpaper | null;
  filter?: WallpaperFilter;
  /** 0–1. Defaults to the homepage's 0.3. */
  opacity?: number;
  /** Auto-rotate through the filtered catalog. */
  autoRotate?: boolean;
  /** Rotation interval in ms (homepage: 20000). */
  rotationIntervalMs?: number;
  /** Crossfade duration in ms (homepage: 1000). */
  fadeDurationMs?: number;
  /** Polaroid-style white frame + caption. */
  frame?: 'none' | 'polaroid';
  className?: string;
  style?: CSSProperties;
  onChange?: (wallpaper: Wallpaper) => void;
}

function Media({
  wallpaper,
  opacity,
  fading,
  fadeDurationMs,
}: {
  wallpaper: Wallpaper;
  opacity: number;
  fading: boolean;
  fadeDurationMs: number;
}) {
  const style: CSSProperties = {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    opacity: fading ? 0 : opacity,
    transition: `opacity ${fadeDurationMs}ms ease`,
  };

  if (isVideoWallpaper(wallpaper)) {
    return (
      <video
        key={wallpaper.url}
        src={wallpaper.url}
        autoPlay
        loop
        muted
        playsInline
        style={style}
      />
    );
  }

  return <img key={wallpaper.url} src={wallpaper.url} alt={wallpaper.title} decoding="async" style={style} />;
}

/**
 * Renders a wallpaper (image or video) the way the QwkSearch homepage does:
 * full-bleed cover, tunable opacity, optional crossfade rotation.
 */
export function WallpaperStage({
  wallpaper: controlled,
  filter,
  opacity = HOMEPAGE_WALLPAPER_SETTINGS.opacity,
  autoRotate = false,
  rotationIntervalMs = HOMEPAGE_WALLPAPER_SETTINGS.rotationIntervalMs,
  fadeDurationMs = HOMEPAGE_WALLPAPER_SETTINGS.fadeDurationMs,
  frame = 'none',
  className,
  style,
  onChange,
}: WallpaperStageProps) {
  const pool = useMemo(() => listWallpapers(filter), [filter]);
  const [current, setCurrent] = useState<Wallpaper | null>(
    () => controlled ?? randomWallpaper(filter),
  );
  const [next, setNext] = useState<Wallpaper | null>(null);
  const [fading, setFading] = useState(false);
  const currentRef = useRef(current);
  currentRef.current = current;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (controlled && controlled.id !== currentRef.current?.id) {
      setCurrent(controlled);
      setNext(null);
      setFading(false);
    }
  }, [controlled]);

  useEffect(() => {
    if (!current || pool.some((w) => w.id === current.id)) return;
    const pick = randomWallpaper(filter);
    if (pick) {
      setCurrent(pick);
      onChangeRef.current?.(pick);
    } else {
      setCurrent(null);
    }
  }, [current, filter, pool]);

  useEffect(() => {
    if (!autoRotate || pool.length < 2) return;

    const tick = () => {
      const shown = currentRef.current;
      const pick = randomWallpaper(filter, shown?.id);
      if (!pick) return;
      if (!shown) {
        setCurrent(pick);
        onChangeRef.current?.(pick);
        return;
      }
      setNext(pick);
      setFading(true);
      window.setTimeout(() => {
        setCurrent(pick);
        setNext(null);
        setFading(false);
        onChangeRef.current?.(pick);
      }, fadeDurationMs);
    };

    const id = window.setInterval(tick, rotationIntervalMs);
    return () => window.clearInterval(id);
  }, [autoRotate, fadeDurationMs, filter, pool.length, rotationIntervalMs]);

  if (!current) {
    return (
      <div className={className} style={{ position: 'relative', overflow: 'hidden', ...style }} />
    );
  }

  const stage = (
    <div
      className={className}
      style={{
        position: 'relative',
        overflow: 'hidden',
        background: '#0b0f14',
        ...style,
      }}
    >
      <Media
        wallpaper={current}
        opacity={opacity}
        fading={fading}
        fadeDurationMs={fadeDurationMs}
      />
      {next && (
        <Media
          wallpaper={next}
          opacity={opacity}
          fading={!fading}
          fadeDurationMs={fadeDurationMs}
        />
      )}
    </div>
  );

  if (frame !== 'polaroid') return stage;

  return (
    <figure
      style={{
        margin: 0,
        padding: '12px 12px 36px',
        background: '#f4f1ea',
        boxShadow: '0 12px 40px rgba(0,0,0,0.35)',
        display: 'inline-block',
        maxWidth: '100%',
      }}
    >
      <div style={{ width: 'min(720px, 80vw)', aspectRatio: '16 / 10' }}>{stage}</div>
      <figcaption
        style={{
          marginTop: 12,
          fontFamily: 'Georgia, "Times New Roman", serif',
          color: '#2a2a2a',
          fontSize: 14,
        }}
      >
        {current.title}
      </figcaption>
    </figure>
  );
}
