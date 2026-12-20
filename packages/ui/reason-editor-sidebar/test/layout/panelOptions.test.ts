/**
 * @fileoverview Unit tests for sidebar panel toggle helpers.
 */
import { describe, expect, it } from 'vitest';
import {
  PANEL_OPTIONS,
  sortPanels,
  togglePanel,
} from '../../src/layout/sidebar/panelOptions';

describe('PANEL_OPTIONS', () => {
  it('lists the five stackable panels in canonical order', () => {
    expect(PANEL_OPTIONS.map((p) => p.type)).toEqual([
      'openTabs',
      'files',
      'outline',
      'related',
      'ai',
    ]);
  });
});

describe('sortPanels', () => {
  it('restores canonical stacking order', () => {
    expect(sortPanels(['ai', 'openTabs', 'files'])).toEqual([
      'openTabs',
      'files',
      'ai',
    ]);
  });
});

describe('togglePanel', () => {
  it('adds a panel and keeps the result sorted', () => {
    expect(togglePanel(['files'], 'openTabs', true)).toEqual([
      'openTabs',
      'files',
    ]);
  });

  it('removes a panel when more than one remain', () => {
    expect(togglePanel(['openTabs', 'files'], 'files', true)).toEqual([
      'openTabs',
    ]);
  });

  it('refuses to clear the last panel when allowEmpty is false', () => {
    expect(togglePanel(['files'], 'files', false)).toEqual(['files']);
  });

  it('allows an empty list when allowEmpty is true', () => {
    expect(togglePanel(['files'], 'files', true)).toEqual([]);
  });
});
