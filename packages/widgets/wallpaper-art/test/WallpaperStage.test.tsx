/**
 * @fileoverview Unit tests for the WallpaperStage React preview.
 */
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WallpaperStage } from '../src/react/WallpaperStage';
import type { Wallpaper } from '../src/types';

const still: Wallpaper = {
  id: 'still-1',
  file: 'still-1.png',
  url: 'https://i.imgur.com/still-1.png',
  kind: 'still',
  format: 'png',
  animated: false,
  title: 'Still One',
  description: 'A still wallpaper',
};

const video: Wallpaper = {
  id: 'video-1',
  file: 'video-1.mp4',
  url: 'https://i.imgur.com/video-1.mp4',
  kind: 'video',
  format: 'mp4',
  animated: true,
  title: 'Video One',
  description: 'A video wallpaper',
};

const still2: Wallpaper = {
  ...still,
  id: 'still-2',
  file: 'still-2.png',
  url: 'https://i.imgur.com/still-2.png',
  title: 'Still Two',
};

vi.mock('../src/api', async () => {
  const actual = await vi.importActual<typeof import('../src/api')>('../src/api');
  return {
    ...actual,
    listWallpapers: vi.fn(() => [still, still2, video]),
    randomWallpaper: vi.fn((_filter?: unknown, excludeId?: string) => {
      const pool = [still, still2, video].filter((w) => w.id !== excludeId);
      return pool[0] ?? null;
    }),
  };
});

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('WallpaperStage', () => {
  it('renders a controlled still image', () => {
    render(<WallpaperStage wallpaper={still} />);
    const img = screen.getByAltText('Still One') as HTMLImageElement;
    expect(img.src).toBe(still.url);
  });

  it('renders a video element for video wallpapers', () => {
    const { container } = render(<WallpaperStage wallpaper={video} />);
    const el = container.querySelector('video') as HTMLVideoElement;
    expect(el).toBeTruthy();
    expect(el.src).toBe(video.url);
    expect(el.muted).toBe(true);
  });

  it('wraps the stage in a polaroid frame with a caption', () => {
    render(<WallpaperStage wallpaper={still} frame="polaroid" />);
    expect(screen.getByText('Still One')).toBeTruthy();
    expect(document.querySelector('figure')).toBeTruthy();
    expect(document.querySelector('figcaption')?.textContent).toBe('Still One');
  });

  it('updates when the controlled wallpaper changes', () => {
    const { rerender } = render(<WallpaperStage wallpaper={still} />);
    expect(screen.getByAltText('Still One')).toBeTruthy();
    rerender(<WallpaperStage wallpaper={still2} />);
    expect(screen.getByAltText('Still Two')).toBeTruthy();
  });

  it('auto-rotates and notifies onChange', () => {
    const onChange = vi.fn();
    render(
      <WallpaperStage
        wallpaper={still}
        autoRotate
        rotationIntervalMs={1000}
        fadeDurationMs={200}
        onChange={onChange}
      />,
    );

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    act(() => {
      vi.advanceTimersByTime(200);
    });

    expect(onChange).toHaveBeenCalled();
    expect(onChange.mock.calls.at(-1)?.[0].id).not.toBe(still.id);
  });

  it('renders an empty shell when there is no wallpaper', async () => {
    const api = await import('../src/api');
    vi.mocked(api.randomWallpaper).mockReturnValueOnce(null);
    vi.mocked(api.listWallpapers).mockReturnValueOnce([]);

    const { container } = render(<WallpaperStage wallpaper={null} filter={{ kind: 'still' }} />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('video')).toBeNull();
  });
});
