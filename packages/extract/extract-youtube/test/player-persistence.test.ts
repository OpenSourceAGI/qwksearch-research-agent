/**
 * @fileoverview Unit tests for floating-player localStorage persistence.
 */

import {
  DEFAULT_STORAGE_KEY,
  clearPlayerState,
  loadPlayerState,
  loadVideoPosition,
  savePlayerState,
  saveVideoPosition,
} from '../src/react/player/playerPersistence';

const KEY = DEFAULT_STORAGE_KEY;

const video = { videoId: 'dQw4w9WgXcQ', title: 'Never Gonna Give You Up' };

function memoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => store.clear(),
    get store() {
      return store;
    },
  };
}

describe('playerPersistence', () => {
  const originalLocalStorage = globalThis.localStorage;
  let storage: ReturnType<typeof memoryStorage>;

  beforeEach(() => {
    storage = memoryStorage();
    Object.defineProperty(globalThis, 'localStorage', {
      value: storage,
      configurable: true,
    });
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2024-06-01T12:00:00.000Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
    Object.defineProperty(globalThis, 'localStorage', {
      value: originalLocalStorage,
      configurable: true,
    });
  });

  it('saves and loads player state within the TTL', () => {
    savePlayerState(KEY, {
      video,
      isMinimized: true,
      playbackRate: 1.5,
      queue: [video],
      savedTime: 42,
    });

    const loaded = loadPlayerState(KEY);
    expect(loaded?.video.videoId).toBe(video.videoId);
    expect(loaded?.isMinimized).toBe(true);
    expect(loaded?.playbackRate).toBe(1.5);
    expect(loaded?.savedTime).toBe(42);
    expect(loadVideoPosition(KEY, video.videoId)).toBe(42);
  });

  it('expires stale player state and video positions', () => {
    savePlayerState(KEY, {
      video,
      isMinimized: false,
      playbackRate: 1,
      queue: [],
      savedTime: 10,
    });

    jest.setSystemTime(new Date('2024-06-03T12:00:00.000Z'));
    expect(loadPlayerState(KEY)).toBeNull();
    expect(storage.getItem(KEY)).toBeNull();

    saveVideoPosition(KEY, video.videoId, 15);
    jest.setSystemTime(new Date('2024-06-05T12:00:00.000Z'));
    expect(loadVideoPosition(KEY, video.videoId)).toBeNull();
  });

  it('clears saved state and ignores corrupt JSON', () => {
    savePlayerState(KEY, {
      video,
      isMinimized: false,
      playbackRate: 1,
      queue: [],
      savedTime: 1,
    });
    clearPlayerState(KEY);
    expect(loadPlayerState(KEY)).toBeNull();

    storage.setItem(KEY, '{not-json');
    expect(loadPlayerState(KEY)).toBeNull();
  });

  it('caps stored video positions at 50 entries', () => {
    for (let i = 0; i < 55; i += 1) {
      jest.setSystemTime(new Date(Date.UTC(2024, 5, 1, 12, 0, i)));
      saveVideoPosition(KEY, `id${String(i).padStart(9, '0')}`, i);
    }

    const raw = storage.getItem(`${KEY}:positions`);
    expect(raw).toBeTruthy();
    const positions = JSON.parse(raw!) as Record<string, unknown>;
    expect(Object.keys(positions)).toHaveLength(50);
    expect(positions['id000000000']).toBeUndefined();
    expect(positions['id000000054']).toBeTruthy();
  });
});
