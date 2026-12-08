import { afterEach, describe, expect, it } from 'vitest';
import { renderReadingXpPanel } from '../content/reading-xp-ui';

describe('renderReadingXpPanel', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('shows total XP, reading level and scroll prompt for a signed-in user', () => {
    const mount = document.createElement('div');
    document.body.appendChild(mount);
    renderReadingXpPanel(mount, {
      user: { id: 'u1', name: 'Ada Lovelace' },
      metrics: {
        words: 1200,
        readingMinutes: 5,
        textStandard: 12,
        textStandardLabel: '11th and 12th grade',
        readabilityScore: 45,
        readabilityLabel: 'Difficult',
      },
      totalXp: 200,
      articlesRead: 2,
      articleXp: 120,
      status: 'scroll',
    });

    expect(mount.querySelector('[data-testid="reading-xp-total"]')?.textContent).toBe('200');
    expect(mount.querySelector('[data-testid="reading-xp-level"]')?.textContent).toBe(
      '11th and 12th grade'
    );
    expect(mount.querySelector('[data-testid="reading-xp-status"]')?.textContent).toMatch(
      /Scroll to finish · \+120 XP/
    );
    expect(mount.querySelector('[data-testid="reading-xp-signin"]')).toBeNull();
  });

  it('offers sign-in when there is no session', () => {
    const mount = document.createElement('div');
    renderReadingXpPanel(mount, {
      user: null,
      metrics: {
        words: 40,
        readingMinutes: 1,
        textStandard: null,
        textStandardLabel: null,
        readabilityScore: null,
        readabilityLabel: null,
      },
      totalXp: 0,
      articlesRead: 0,
      articleXp: 10,
      status: 'signed_out',
    });
    expect(mount.querySelector('[data-testid="reading-xp-signin"]')).not.toBeNull();
    expect(mount.querySelector('[data-testid="reading-xp-status"]')?.textContent).toBe(
      'Sign in to earn XP'
    );
  });
});
