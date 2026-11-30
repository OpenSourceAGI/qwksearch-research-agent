/**
 * @fileoverview The cog on the homepage news card: opens by keyboard, lists
 * every provider in the registry with the current one selected, and a choice
 * is stored under the settings key and announced to the homepage.
 *
 * Uses the real `trending-news-api` (the registry and the persistence helpers),
 * which CI builds before the tests run.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NEWS_PROVIDERS } from 'trending-news-api';
import NewsProviderMenu from '../src/components/ChatConversation/NewsProviderMenu';

// Radix measures with these in a real browser; jsdom has neither.
beforeEach(() => {
  localStorage.clear();
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  Element.prototype.scrollIntoView ??= () => {};
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.releasePointerCapture ??= () => {};
});

afterEach(() => cleanup());

function openMenu() {
  const cog = screen.getByRole('button', { name: 'News settings' });
  cog.focus();
  fireEvent.keyDown(cog, { key: 'Enter' });
  return cog;
}

describe('NewsProviderMenu', () => {
  it('is a labelled, focusable button that opens from the keyboard', async () => {
    render(<NewsProviderMenu />);

    const cog = screen.getByRole('button', { name: 'News settings' });
    expect(cog.tagName).toBe('BUTTON');
    expect(cog.getAttribute('aria-haspopup')).toBe('menu');
    expect(cog.getAttribute('aria-expanded')).toBe('false');

    openMenu();

    expect(await screen.findByRole('menu')).toBeTruthy();
    expect(cog.getAttribute('aria-expanded')).toBe('true');
  });

  it('offers every provider as a radio item, with the default selected', async () => {
    render(<NewsProviderMenu />);
    openMenu();

    const items = await screen.findAllByRole('menuitemradio');
    expect(items.map((item) => item.textContent)).toEqual(
      NEWS_PROVIDERS.map((p) => expect.stringContaining(p.label) as unknown as string),
    );
    const checked = items.filter((item) => item.getAttribute('aria-checked') === 'true');
    expect(checked).toHaveLength(1);
    expect(checked[0].textContent).toContain('Trending topics');
  });

  it('marks the provider it is given', async () => {
    render(<NewsProviderMenu value="hckr" />);
    openMenu();

    const checked = (await screen.findAllByRole('menuitemradio')).filter(
      (item) => item.getAttribute('aria-checked') === 'true',
    );
    expect(checked.map((item) => item.textContent)).toEqual([expect.stringContaining('hckr news')]);
  });

  it('treats a value that names no provider as the default', async () => {
    render(<NewsProviderMenu value="bogus" />);
    openMenu();

    const checked = (await screen.findAllByRole('menuitemradio')).filter(
      (item) => item.getAttribute('aria-checked') === 'true',
    );
    expect(checked[0].textContent).toContain('Trending topics');
  });

  it('stores the choice, announces it, and closes', async () => {
    const onChange = vi.fn();
    const announced = vi.fn();
    window.addEventListener('client-config-changed', announced);
    render(<NewsProviderMenu onChange={onChange} />);
    openMenu();

    const hckr = (await screen.findAllByRole('menuitemradio')).find((item) =>
      item.textContent?.includes('hckr news'),
    )!;
    fireEvent.click(hckr);

    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    expect(localStorage.getItem('trendingNewsSource')).toBe('hckr');
    expect(onChange).toHaveBeenCalledWith('hckr');
    expect(announced).toHaveBeenCalled();
    window.removeEventListener('client-config-changed', announced);
  });

  it('stores the choice even when nobody listens through onChange', async () => {
    render(<NewsProviderMenu />);
    openMenu();

    const hckr = (await screen.findAllByRole('menuitemradio')).find((item) =>
      item.textContent?.includes('hckr news'),
    )!;
    fireEvent.click(hckr);

    await waitFor(() => expect(localStorage.getItem('trendingNewsSource')).toBe('hckr'));
  });

  it('closes on Escape and gives focus back to the cog', async () => {
    render(<NewsProviderMenu />);
    const cog = openMenu();

    const menu = await screen.findByRole('menu');
    fireEvent.keyDown(menu, { key: 'Escape' });

    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    expect(document.activeElement).toBe(cog);
  });
});
