/**
 * Reading-mode XP chrome: sidebar panel, scroll-to-finish watcher, and toast.
 * Talks to the background for session + awards (cookies + chrome.storage).
 */
import {
  articleKey,
  hasFinishedReading,
  xpForReadingLevel,
  type AwardReadingXpResult,
  type UserReadingXp,
} from '../lib/reading-xp';
import type { QwkSearchUser } from '../lib/qwksearch-auth';
import { LOGIN_URL } from '../lib/qwksearch-auth';

/** Subset of paper-metrics `TextMetrics` used by the reading XP panel. */
export interface ReadingXpMetrics {
  words: number;
  readingMinutes: number;
  textStandard: number | null;
  textStandardLabel: string | null;
  readabilityScore: number | null;
  readabilityLabel: string | null;
}

type SessionResponse = { ok: true; user: QwkSearchUser | null } | { ok: false; error: string };
type XpResponse =
  | { ok: true; xp: UserReadingXp; userId: string | null }
  | { ok: false; error: string };
type AwardResponse =
  | { ok: true; result: AwardReadingXpResult; userId: string | null }
  | { ok: false; error: string };

function send<T>(message: object): Promise<T> {
  return new Promise((resolve, reject) => {
    try {
      chrome.runtime.sendMessage(message, (response: T) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        resolve(response);
      });
    } catch (error) {
      reject(error);
    }
  });
}

export async function requestSession(): Promise<QwkSearchUser | null> {
  const res = await send<SessionResponse>({ type: 'getQwkSearchSession' });
  return res?.ok ? res.user : null;
}

export async function requestUserXp(): Promise<{ xp: UserReadingXp; userId: string | null }> {
  const res = await send<XpResponse>({ type: 'getReadingXp' });
  if (!res?.ok) return { xp: { totalXp: 0, articlesRead: 0, awards: {} }, userId: null };
  return { xp: res.xp, userId: res.userId };
}

export async function requestAward(input: {
  url: string;
  title?: string;
  textStandard: number | null;
  textStandardLabel?: string | null;
}): Promise<AwardReadingXpResult> {
  const res = await send<AwardResponse>({ type: 'awardReadingXp', ...input });
  if (!res?.ok) {
    return { awarded: false, reason: 'missing_user', totalXp: 0, articlesRead: 0 };
  }
  return res.result;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function gradeLabel(metrics: Pick<ReadingXpMetrics, 'textStandard' | 'textStandardLabel' | 'readabilityLabel'>): string {
  if (metrics.textStandardLabel) return metrics.textStandardLabel;
  if (metrics.textStandard != null) return `Grade ${metrics.textStandard}`;
  return metrics.readabilityLabel ? String(metrics.readabilityLabel) : 'Unscored';
}

export function renderReadingXpPanel(
  mount: HTMLElement,
  opts: {
    user: QwkSearchUser | null;
    metrics: ReadingXpMetrics;
    totalXp: number;
    articlesRead: number;
    articleXp: number;
    status: 'signed_out' | 'scroll' | 'awarded' | 'already';
  }
): void {
  const { user, metrics, totalXp, articlesRead, articleXp, status } = opts;
  const level = gradeLabel(metrics);
  const ease =
    metrics.readabilityScore != null
      ? `${metrics.readabilityScore}/100 ${metrics.readabilityLabel ?? ''}`.trim()
      : '—';

  let statusLine: string;
  if (status === 'signed_out') {
    statusLine = 'Sign in to earn XP';
  } else if (status === 'awarded') {
    statusLine = `+${articleXp} XP earned`;
  } else if (status === 'already') {
    statusLine = `Already +${articleXp} XP`;
  } else {
    statusLine = `Scroll to finish · +${articleXp} XP`;
  }

  mount.innerHTML = `
    <div data-testid="reading-xp-panel" style="font-family:system-ui,-apple-system,sans-serif;font-size:12px;line-height:1.4;color:#0f172a">
      <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#64748b;margin-bottom:10px">Reading XP</div>
      <div style="background:#fff;border:1px solid #cbd5e1;border-radius:10px;padding:10px;margin-bottom:10px;box-shadow:0 1px 2px rgba(15,23,42,0.04)">
        <div style="font-size:22px;font-weight:800;color:#0f172a" data-testid="reading-xp-total">${totalXp}</div>
        <div style="color:#64748b;margin-top:2px">total XP${user ? ` · ${escapeHtml(user.name.split(' ')[0] || 'you')}` : ''}</div>
        <div style="color:#94a3b8;margin-top:4px" data-testid="reading-xp-articles">${articlesRead} article${articlesRead === 1 ? '' : 's'}</div>
      </div>
      <div style="background:#fff;border:1px solid #cbd5e1;border-radius:10px;padding:10px;margin-bottom:10px">
        <div style="color:#64748b;margin-bottom:4px">This article</div>
        <div style="font-weight:700;color:#0f172a" data-testid="reading-xp-level">${escapeHtml(level)}</div>
        <div style="color:#64748b;margin-top:4px">${escapeHtml(ease)}</div>
        <div style="color:#64748b;margin-top:4px">${metrics.words} words · ${metrics.readingMinutes} min</div>
      </div>
      <div data-testid="reading-xp-status" style="font-weight:600;color:${status === 'awarded' ? '#15803d' : status === 'signed_out' ? '#b45309' : '#334155'};margin-bottom:8px">${escapeHtml(statusLine)}</div>
      ${
        !user
          ? `<button type="button" data-testid="reading-xp-signin" style="width:100%;border:none;border-radius:8px;background:#334155;color:#fff;padding:8px 10px;font-size:12px;font-weight:600;cursor:pointer">Sign in</button>`
          : ''
      }
    </div>
  `;

  const signInBtn = mount.querySelector('[data-testid="reading-xp-signin"]') as HTMLButtonElement | null;
  if (signInBtn) {
    signInBtn.onclick = () => {
      chrome.runtime.sendMessage({ type: 'openTab', url: LOGIN_URL, bg: false });
    };
  }
}

export function showXpToast(overlay: HTMLElement, xp: number, totalXp: number): void {
  const existing = overlay.querySelector('[data-testid="reading-xp-toast"]');
  existing?.remove();
  const toast = document.createElement('div');
  toast.setAttribute('data-testid', 'reading-xp-toast');
  toast.setAttribute('role', 'status');
  toast.style.cssText =
    'position:fixed;bottom:28px;left:50%;transform:translateX(-50%);z-index:1000001;background:#0f172a;color:#fff;padding:12px 18px;border-radius:999px;font:600 14px system-ui,-apple-system,sans-serif;box-shadow:0 8px 24px rgba(15,23,42,0.25)';
  toast.textContent = `+${xp} XP · ${totalXp} total`;
  overlay.appendChild(toast);
  window.setTimeout(() => toast.remove(), 3200);
}

/**
 * Wire the XP panel into an active reading-mode overlay and award XP once the
 * reader scrolls far enough (idempotent per article URL).
 */
export async function setupReadingXpForArticle(opts: {
  overlay: HTMLElement;
  controls: HTMLElement;
  scrollRoot: HTMLElement;
  url: string;
  title: string;
  metrics: ReadingXpMetrics;
}): Promise<() => void> {
  const articleXp = xpForReadingLevel(opts.metrics.textStandard);
  const key = articleKey(opts.url);
  let awarded = false;
  let disposed = false;

  const user = await requestSession();
  const { xp } = await requestUserXp();
  const prior = user ? xp.awards[key] : undefined;

  const paint = (status: 'signed_out' | 'scroll' | 'awarded' | 'already', totalXp = xp.totalXp, articlesRead = xp.articlesRead) => {
    if (disposed) return;
    renderReadingXpPanel(opts.controls, {
      user,
      metrics: opts.metrics,
      totalXp,
      articlesRead,
      articleXp: prior?.xp ?? articleXp,
      status,
    });
  };

  if (!user) {
    paint('signed_out');
    return () => {
      disposed = true;
    };
  }

  if (prior) {
    awarded = true;
    paint('already');
    return () => {
      disposed = true;
    };
  }

  paint('scroll');

  const tryAward = async () => {
    if (disposed || awarded || !user) return;
    if (!hasFinishedReading(opts.scrollRoot.scrollTop, opts.scrollRoot.clientHeight, opts.scrollRoot.scrollHeight)) {
      return;
    }
    awarded = true;
    const result = await requestAward({
      url: opts.url,
      title: opts.title,
      textStandard: opts.metrics.textStandard,
      textStandardLabel: opts.metrics.textStandardLabel,
    });
    if (disposed) return;
    if (result.awarded) {
      paint('awarded', result.totalXp, result.articlesRead);
      showXpToast(opts.overlay, result.xp, result.totalXp);
    } else if (result.award) {
      paint('already', result.totalXp, result.articlesRead);
    } else {
      paint('signed_out');
    }
  };

  const onScroll = () => {
    void tryAward();
  };
  opts.scrollRoot.addEventListener('scroll', onScroll, { passive: true });
  // Short articles that fit on one screen count as finished immediately.
  void tryAward();

  return () => {
    disposed = true;
    opts.scrollRoot.removeEventListener('scroll', onScroll);
  };
}
