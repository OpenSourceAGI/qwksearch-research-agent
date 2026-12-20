/**
 * @fileoverview Unit tests for localStorage-backed file source CRUD.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  FILE_SOURCES_CHANGED_EVENT,
  addFileSource,
  deleteFileSource,
  getActiveFileSource,
  getActiveFileSourceId,
  getFileSources,
  saveFileSources,
  setActiveFileSourceId,
  testFileSourceConnection,
  updateFileSource,
} from '../src/lib/file-sources';

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('getFileSources', () => {
  it('returns the default local source when nothing is stored', () => {
    const sources = getFileSources();
    expect(sources).toHaveLength(1);
    expect(sources[0].id).toBe('local-default');
  });

  it('prepends the default local source when it is missing from storage', () => {
    window.localStorage.setItem(
      'REASON-file-sources',
      JSON.stringify([
        {
          id: 'ssh-1',
          name: 'Server',
          type: 'ssh',
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
        },
      ]),
    );
    const sources = getFileSources();
    expect(sources[0].id).toBe('local-default');
    expect(sources[1].id).toBe('ssh-1');
  });

  it('recovers from corrupt JSON', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    window.localStorage.setItem('REASON-file-sources', '{bad');
    expect(getFileSources()[0].id).toBe('local-default');
    expect(consoleError).toHaveBeenCalled();
  });
});

describe('add/update/delete file sources', () => {
  it('adds a source, updates it, and dispatches a change event', () => {
    const events: Event[] = [];
    window.addEventListener(FILE_SOURCES_CHANGED_EVENT, (e) => events.push(e));

    const created = addFileSource({
      name: 'Docs',
      type: 'local',
    } as Parameters<typeof addFileSource>[0]);
    expect(created.id).toMatch(/^local-/);
    expect(getFileSources().some((s) => s.id === created.id)).toBe(true);
    expect(events.length).toBeGreaterThan(0);

    updateFileSource(created.id, { name: 'Docs Renamed' } as never);
    expect(getFileSources().find((s) => s.id === created.id)?.name).toBe(
      'Docs Renamed',
    );
  });

  it('refuses to delete the default local source', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    deleteFileSource('local-default');
    expect(getFileSources().some((s) => s.id === 'local-default')).toBe(true);
    expect(warn).toHaveBeenCalled();
  });

  it('deletes a custom source and resets the active id when needed', () => {
    const created = addFileSource({
      name: 'Remote',
      type: 'ssh',
    } as Parameters<typeof addFileSource>[0]);
    setActiveFileSourceId(created.id);
    expect(getActiveFileSourceId()).toBe(created.id);

    deleteFileSource(created.id);
    expect(getFileSources().some((s) => s.id === created.id)).toBe(false);
    expect(getActiveFileSourceId()).toBe('local-default');
  });
});

describe('active source helpers', () => {
  it('reads and writes the active source id', () => {
    setActiveFileSourceId('ssh-99');
    expect(getActiveFileSourceId()).toBe('ssh-99');
    expect(getActiveFileSource().id).toBe('local-default');
  });

  it('only reports local sources as connectable today', async () => {
    await expect(
      testFileSourceConnection({
        id: 'local-default',
        name: 'Local Files',
        type: 'local',
        isDefault: true,
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      }),
    ).resolves.toBe(true);

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await expect(
      testFileSourceConnection({
        id: 'ssh-1',
        name: 'SSH',
        type: 'ssh',
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      } as never),
    ).resolves.toBe(false);
    expect(warn).toHaveBeenCalled();
  });

  it('saveFileSources persists the list', () => {
    saveFileSources([
      {
        id: 'local-default',
        name: 'Local Files',
        type: 'local',
        isDefault: true,
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      },
    ]);
    expect(JSON.parse(window.localStorage.getItem('REASON-file-sources')!)).toHaveLength(
      1,
    );
  });
});
