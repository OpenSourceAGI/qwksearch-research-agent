/**
 * @fileoverview One log line for a failed database query, root cause first.
 *
 * Drizzle wraps every driver error in a `DrizzleQueryError` whose message is
 * only `Failed query: <sql>\nparams: <values>`. What actually went wrong —
 * `D1_ERROR: no such table: api_rate_limit_counters: SQLITE_ERROR` — is on
 * `error.cause`, and logging the error object puts the SQL and the stack in
 * front of it, where Workers Logs truncate the line before the cause appears.
 */

/** How deep to follow `error.cause` before assuming the chain is a cycle. */
const MAX_CAUSE_DEPTH = 5;

/** Longest single message kept; Drizzle's includes the whole statement. */
const MAX_MESSAGE_CHARS = 300;

function messageOf(value: unknown): string {
  if (value instanceof Error) return value.message;
  if (value && typeof value === "object" && "message" in value) {
    return String((value as { message: unknown }).message);
  }
  return String(value);
}

/**
 * Every message in `error`'s cause chain, innermost first, joined by ` <- `.
 * Only the first line of each is kept, which also leaves Drizzle's
 * `params: …` line — client IPs, for the rate limiter — out of the log.
 */
export function describeDbError(error: unknown): string {
  const messages: string[] = [];
  let current: unknown = error;
  for (let depth = 0; depth <= MAX_CAUSE_DEPTH && current !== undefined && current !== null; depth++) {
    const firstLine = messageOf(current).split("\n", 1)[0].trim().slice(0, MAX_MESSAGE_CHARS);
    if (firstLine && !messages.includes(firstLine)) messages.push(firstLine);
    current = current instanceof Error ? current.cause : undefined;
  }
  return messages.length ? messages.reverse().join(" <- ") : "unknown error";
}
