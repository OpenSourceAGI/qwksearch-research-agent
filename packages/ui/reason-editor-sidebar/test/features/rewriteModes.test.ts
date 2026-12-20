/**
 * @fileoverview Unit tests for AI rewrite mode persistence.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_REWRITE_MODES,
  getRewriteModes,
  resetRewriteModes,
  saveRewriteModes,
} from '../../src/features/ai-rewrite/rewriteModes';

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('rewriteModes', () => {
  it('falls back to defaults when nothing is stored', () => {
    expect(getRewriteModes()).toEqual(DEFAULT_REWRITE_MODES);
  });

  it('reads and writes custom modes', () => {
    const custom = [
      {
        id: 'formal',
        name: 'Formal',
        prompt: 'Make it formal',
        color: 'gray',
      },
    ];
    saveRewriteModes(custom);
    expect(getRewriteModes()).toEqual(custom);
    expect(JSON.parse(localStorage.getItem('REASON-rewrite-modes')!)).toEqual(
      custom,
    );
  });

  it('resets to the built-in defaults', () => {
    saveRewriteModes([{ id: 'x', name: 'X', prompt: 'x' }]);
    resetRewriteModes();
    expect(getRewriteModes()).toEqual(DEFAULT_REWRITE_MODES);
  });

  it('recovers from corrupt storage', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    localStorage.setItem('REASON-rewrite-modes', '{bad');
    expect(getRewriteModes()).toEqual(DEFAULT_REWRITE_MODES);
    expect(error).toHaveBeenCalled();
  });
});
