import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  ENTERPRISE_SECTION_HREF,
  ENTERPRISE_SECTION_ID,
  OPEN_ENTERPRISE_EVENT,
  isEnterpriseSignupHash,
  openEnterpriseSignup,
} from '../enterprise-signup-section';

describe('enterprise-signup-section', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('names a stable section id and footer href', () => {
    expect(ENTERPRISE_SECTION_ID).toBe('enterprise');
    expect(ENTERPRISE_SECTION_HREF).toBe('/#enterprise');
  });

  it('recognises the enterprise hash with or without a leading #', () => {
    expect(isEnterpriseSignupHash('#enterprise')).toBe(true);
    expect(isEnterpriseSignupHash('enterprise')).toBe(true);
    expect(isEnterpriseSignupHash('#downloads')).toBe(false);
  });

  it('sets the hash and dispatches the open event', () => {
    const listeners = new Map<string, Set<EventListener>>();
    const location = { pathname: '/', search: '', hash: '' };
    const history = {
      replaceState: (_state: unknown, _title: string, url: string) => {
        const parsed = new URL(url, 'http://localhost');
        location.pathname = parsed.pathname;
        location.search = parsed.search;
        location.hash = parsed.hash;
      },
    };
    const windowMock = {
      location,
      history,
      addEventListener: (type: string, listener: EventListener) => {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type)!.add(listener);
      },
      removeEventListener: (type: string, listener: EventListener) => {
        listeners.get(type)?.delete(listener);
      },
      dispatchEvent: (event: Event) => {
        for (const listener of listeners.get(event.type) ?? []) {
          listener(event);
        }
        return true;
      },
    };
    vi.stubGlobal('window', windowMock);

    const spy = vi.fn();
    window.addEventListener(OPEN_ENTERPRISE_EVENT, spy);

    openEnterpriseSignup();

    expect(window.location.hash).toBe('#enterprise');
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
