/**
 * Reading-mode XP: award points per signed-in user when they finish an article
 * in the extension's full-page reader. Points scale with paper-metrics
 * `textStandard` (grade level). Totals live in `chrome.storage.local`.
 */

export const READING_XP_STORAGE_KEY = 'qwkReadingXp';

/** Scroll depth (0–1) that counts as finishing the article. */
export const READ_FINISH_RATIO = 0.9;

/**
 * XP for one finished article from paper-metrics reading grade.
 * `textStandard` is 1–18; each grade is worth 10 XP (grade 8 → 80).
 * Unscorable / too-short text still awards a small completion bonus.
 */
export function xpForReadingLevel(textStandard: number | null | undefined): number {
  if (textStandard == null || !Number.isFinite(textStandard) || textStandard < 1) {
    return 10;
  }
  return Math.round(Math.min(18, textStandard) * 10);
}

/** Stable key for deduping awards for the same article URL. */
export function articleKey(url: string): string {
  try {
    const u = new URL(url);
    u.hash = '';
    // Drop trailing slash so example.com/a and example.com/a/ match.
    if (u.pathname.length > 1 && u.pathname.endsWith('/')) {
      u.pathname = u.pathname.slice(0, -1);
    }
    return u.toString();
  } catch {
    return url.trim();
  }
}

export interface ReadingXpAward {
  xp: number;
  textStandard: number | null;
  textStandardLabel: string | null;
  title: string;
  url: string;
  awardedAt: string;
}

export interface UserReadingXp {
  totalXp: number;
  articlesRead: number;
  /** One entry per article URL the user has already been awarded for. */
  awards: Record<string, ReadingXpAward>;
}

export type ReadingXpStore = Record<string, UserReadingXp>;

type StorageArea = Pick<chrome.storage.StorageArea, 'get' | 'set'>;

export function emptyUserXp(): UserReadingXp {
  return { totalXp: 0, articlesRead: 0, awards: {} };
}

export async function loadReadingXpStore(
  storage: StorageArea = chrome.storage.local
): Promise<ReadingXpStore> {
  const stored = await storage.get(READING_XP_STORAGE_KEY);
  const value = stored[READING_XP_STORAGE_KEY];
  return value && typeof value === 'object' ? (value as ReadingXpStore) : {};
}

export async function getUserReadingXp(
  userId: string,
  storage: StorageArea = chrome.storage.local
): Promise<UserReadingXp> {
  const store = await loadReadingXpStore(storage);
  return store[userId] ?? emptyUserXp();
}

export interface AwardReadingXpInput {
  userId: string;
  url: string;
  title?: string;
  textStandard: number | null;
  textStandardLabel?: string | null;
}

export type AwardReadingXpResult =
  | { awarded: true; xp: number; totalXp: number; articlesRead: number; award: ReadingXpAward }
  | { awarded: false; reason: 'already_awarded' | 'missing_user'; totalXp: number; articlesRead: number; award?: ReadingXpAward };

/**
 * Persist XP for a finished article. Idempotent per (userId, article URL).
 */
export async function awardReadingXp(
  input: AwardReadingXpInput,
  storage: StorageArea = chrome.storage.local
): Promise<AwardReadingXpResult> {
  const { userId, url } = input;
  if (!userId) {
    return { awarded: false, reason: 'missing_user', totalXp: 0, articlesRead: 0 };
  }

  const key = articleKey(url);
  const store = await loadReadingXpStore(storage);
  const user = store[userId] ?? emptyUserXp();
  const existing = user.awards[key];
  if (existing) {
    return {
      awarded: false,
      reason: 'already_awarded',
      totalXp: user.totalXp,
      articlesRead: user.articlesRead,
      award: existing,
    };
  }

  const xp = xpForReadingLevel(input.textStandard);
  const award: ReadingXpAward = {
    xp,
    textStandard: input.textStandard,
    textStandardLabel: input.textStandardLabel ?? null,
    title: (input.title || '').trim() || key,
    url: key,
    awardedAt: new Date().toISOString(),
  };
  const next: UserReadingXp = {
    totalXp: user.totalXp + xp,
    articlesRead: user.articlesRead + 1,
    awards: { ...user.awards, [key]: award },
  };
  await storage.set({ [READING_XP_STORAGE_KEY]: { ...store, [userId]: next } });
  return {
    awarded: true,
    xp,
    totalXp: next.totalXp,
    articlesRead: next.articlesRead,
    award,
  };
}

/** True when the scrollable reader has been scrolled far enough to count as finished. */
export function hasFinishedReading(
  scrollTop: number,
  clientHeight: number,
  scrollHeight: number,
  ratio: number = READ_FINISH_RATIO
): boolean {
  if (scrollHeight <= clientHeight) return true;
  const maxScroll = scrollHeight - clientHeight;
  if (maxScroll <= 0) return true;
  return scrollTop / maxScroll >= ratio;
}
