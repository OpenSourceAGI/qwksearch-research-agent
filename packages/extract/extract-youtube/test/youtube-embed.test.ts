/**
 * @fileoverview Unit tests for YouTube embed URL helpers and postMessage commands.
 */

import {
  YOUTUBE_ORIGIN,
  buildEmbedUrl,
  describePlayerError,
  sendCommand,
  startListening,
  thumbnailUrl,
  watchUrl,
} from '../src/react/player/youtubeEmbed';

describe('describePlayerError', () => {
  it('maps known codes and falls back for unknown ones', () => {
    expect(describePlayerError(100)).toMatch(/private or has been removed/i);
    expect(describePlayerError(153)).toMatch(/blocked this embed/i);
    expect(describePlayerError(999)).toBe(
      'The video player reported error 999.',
    );
  });
});

describe('buildEmbedUrl / watchUrl / thumbnailUrl', () => {
  const originalWindow = globalThis.window;

  afterEach(() => {
    if (originalWindow === undefined) {
      // @ts-expect-error restore node without window
      delete globalThis.window;
    } else {
      globalThis.window = originalWindow;
    }
  });

  it('builds an embed URL with optional autoplay and start', () => {
    // @ts-expect-error jsdom-less node suite
    globalThis.window = { location: { origin: 'https://app.example' } };

    const url = buildEmbedUrl('dQw4w9WgXcQ', {
      autoplay: true,
      controls: false,
      startSeconds: 12.8,
    });
    expect(url).toContain(`${YOUTUBE_ORIGIN}/embed/dQw4w9WgXcQ?`);
    expect(url).toContain('enablejsapi=1');
    expect(url).toContain('autoplay=1');
    expect(url).toContain('controls=0');
    expect(url).toContain('start=12');
    expect(url).toContain('origin=https%3A%2F%2Fapp.example');
    expect(url).toContain('widget_referrer=https%3A%2F%2Fapp.example');
  });

  it('omits origin params when window is unavailable', () => {
    // @ts-expect-error simulate SSR
    delete globalThis.window;
    const url = buildEmbedUrl('dQw4w9WgXcQ');
    expect(url).not.toContain('origin=');
    expect(url).not.toContain('widget_referrer=');
  });

  it('builds watch and thumbnail URLs', () => {
    expect(watchUrl('dQw4w9WgXcQ')).toBe(
      `${YOUTUBE_ORIGIN}/watch?v=dQw4w9WgXcQ`,
    );
    expect(watchUrl('dQw4w9WgXcQ', 30)).toBe(
      `${YOUTUBE_ORIGIN}/watch?v=dQw4w9WgXcQ&t=30`,
    );
    expect(thumbnailUrl('dQw4w9WgXcQ')).toBe(
      'https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
    );
    expect(thumbnailUrl('dQw4w9WgXcQ', 'default')).toBe(
      'https://img.youtube.com/vi/dQw4w9WgXcQ/default.jpg',
    );
  });
});

describe('startListening / sendCommand', () => {
  it('posts listening and command messages to the iframe', () => {
    const postMessage = jest.fn();
    const iframe = {
      id: 'player-1',
      contentWindow: { postMessage },
    } as unknown as HTMLIFrameElement;

    startListening(iframe);
    expect(postMessage).toHaveBeenCalledWith(
      JSON.stringify({
        event: 'listening',
        id: 'player-1',
        channel: 'widget',
      }),
      YOUTUBE_ORIGIN,
    );

    sendCommand(iframe, 'seekTo', [42, true]);
    expect(postMessage).toHaveBeenCalledWith(
      JSON.stringify({ event: 'command', func: 'seekTo', args: [42, true] }),
      YOUTUBE_ORIGIN,
    );
  });

  it('no-ops when the iframe is missing', () => {
    expect(() => startListening(null)).not.toThrow();
    expect(() => sendCommand(null, 'playVideo')).not.toThrow();
  });
});
