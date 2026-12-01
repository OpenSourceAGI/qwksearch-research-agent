import { afterEach, describe, expect, it, vi } from 'vitest';

// Over stdio, stdout is the MCP protocol stream, so the guard must send every
// stdout-bound console method to stderr.

const original = { log: console.log, info: console.info, debug: console.debug, error: console.error };

afterEach(() => {
  Object.assign(console, original);
  vi.resetModules();
});

describe('stdout guard', () => {
  it.each(['log', 'info', 'debug'] as const)('routes console.%s to stderr', async (method) => {
    const stderr = vi.fn();
    console.error = stderr;

    await import('../src/lib/stdout-guard.js');
    console[method]('Search "x": 0 results', { n: 1 });

    expect(stderr).toHaveBeenCalledWith('Search "x": 0 results', { n: 1 });
  });

  it('is imported before anything else in the server entry', async () => {
    const { readFile } = await import('node:fs/promises');
    const entry = await readFile(new URL('../src/index.ts', import.meta.url), 'utf8');

    expect(entry.split('\n')[0]).toBe('import "./lib/stdout-guard.js";');
  });
});
