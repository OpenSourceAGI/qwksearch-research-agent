/**
 * Background handlers for reading-mode XP: resolve the signed-in user (cookies
 * only work reliably from the extension process) and award / read totals.
 */
import { fetchSession } from '../lib/qwksearch-auth';
import {
  awardReadingXp,
  getUserReadingXp,
  type AwardReadingXpInput,
  type AwardReadingXpResult,
  type UserReadingXp,
} from '../lib/reading-xp';

export type ReadingXpMessage =
  | { type: 'getQwkSearchSession' }
  | { type: 'getReadingXp' }
  | {
      type: 'awardReadingXp';
      url: string;
      title?: string;
      textStandard: number | null;
      textStandardLabel?: string | null;
    };

export type ReadingXpResponse =
  | { ok: true; user: Awaited<ReturnType<typeof fetchSession>> }
  | { ok: true; xp: UserReadingXp; userId: string | null }
  | { ok: true; result: AwardReadingXpResult; userId: string | null }
  | { ok: false; error: string };

function isReadingXpMessage(msg: unknown): msg is ReadingXpMessage {
  if (!msg || typeof msg !== 'object' || !('type' in msg)) return false;
  const type = (msg as { type: unknown }).type;
  return type === 'getQwkSearchSession' || type === 'getReadingXp' || type === 'awardReadingXp';
}

/**
 * Handles reading-XP messages. Returns true when this message was claimed so
 * the caller can keep the channel open for an async `sendResponse`.
 */
export function handleReadingXpMessage(
  message: unknown,
  sendResponse: (response: ReadingXpResponse) => void
): boolean {
  if (!isReadingXpMessage(message)) return false;

  if (message.type === 'getQwkSearchSession') {
    fetchSession()
      .then((user) => sendResponse({ ok: true, user }))
      .catch((error) =>
        sendResponse({ ok: false, error: error instanceof Error ? error.message : String(error) })
      );
    return true;
  }

  if (message.type === 'getReadingXp') {
    fetchSession()
      .then(async (user) => {
        if (!user) {
          sendResponse({ ok: true, xp: { totalXp: 0, articlesRead: 0, awards: {} }, userId: null });
          return;
        }
        const xp = await getUserReadingXp(user.id);
        sendResponse({ ok: true, xp, userId: user.id });
      })
      .catch((error) =>
        sendResponse({ ok: false, error: error instanceof Error ? error.message : String(error) })
      );
    return true;
  }

  // awardReadingXp
  fetchSession()
    .then(async (user) => {
      if (!user) {
        sendResponse({
          ok: true,
          userId: null,
          result: { awarded: false, reason: 'missing_user', totalXp: 0, articlesRead: 0 },
        });
        return;
      }
      const input: AwardReadingXpInput = {
        userId: user.id,
        url: message.url,
        title: message.title,
        textStandard: message.textStandard,
        textStandardLabel: message.textStandardLabel,
      };
      const result = await awardReadingXp(input);
      sendResponse({ ok: true, userId: user.id, result });
    })
    .catch((error) =>
      sendResponse({ ok: false, error: error instanceof Error ? error.message : String(error) })
    );
  return true;
}
