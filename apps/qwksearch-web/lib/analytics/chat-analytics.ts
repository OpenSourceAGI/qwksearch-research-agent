/**
 * @fileoverview Server-side Agent Analytics for `POST /api/agent/chat`.
 *
 * One {@link ChatAnalytics} per request. It builds Amplitude `[Agent]` events
 * by hand and posts them through {@link FetchAmplitudeClient}, because
 * `@amplitude/ai` cannot be bundled into a Cloudflare Worker (see that file).
 * The events are:
 *
 * - `[Agent] User Message`  — when the request has been accepted.
 * - `[Agent] Tool Call`     — per tool the engine ran (name, success, latency).
 * - `[Agent] AI Response`   — when the engine finishes or fails (model,
 *   provider, latency, token usage, error flag).
 *
 * There is no separate "session start" event: Agent Analytics derives a
 * session from the first event carrying a new `[Agent] Session ID`. The
 * `chatId` is that ID, so the first request for a chat is Turn 1 and carries
 * `is_new_session: true`.
 *
 * **Metadata only.** Message text, tool arguments and tool output never enter
 * this module — the engines' analytics emissions do not carry them, and the
 * events carry no `$llm_message`.
 *
 * **Never breaks the request.** Every public method swallows its own failures,
 * and the network flush runs on `ctx.waitUntil` and cannot reject. With no
 * `AMPLITUDE_AI_API_KEY` the tracker is a no-op.
 */

import type { EventEmitter } from "node:events";
import { getRequestExecutionContext } from "vinext/shims/request-context";
import { AGENT_ANALYTICS_EVENT, type AgentAnalyticsEmission } from "./agent-events";
import { FetchAmplitudeClient } from "./fetch-amplitude-client";

/** Stable across requests so Agent Analytics groups turns under one agent. */
export const AGENT_ID = "qwksearch-chat";

const MAX_ERROR_LENGTH = 200;

export type ChatEngineName = "lobe" | "meta-search";

export interface ChatAnalyticsInit {
  /** `AMPLITUDE_AI_API_KEY`. Undefined or empty disables the tracker. */
  apiKey: string | undefined;
  /** Signed-in user, or null for a guest. */
  userId: string | null;
  /** Doubles as `[Agent] Session ID`. */
  chatId: string;
  messageId?: string;
  /** Prior `[role, content]` tuples from the request; only roles are read. */
  history: ReadonlyArray<ReadonlyArray<unknown>> | undefined;
  providerId: string;
  modelKey: string;
  focusMode: string;
  engine: ChatEngineName;
  /** Injected for tests; production uses a per-request fetch client. */
  client?: Pick<FetchAmplitudeClient, "track" | "flush">;
  /** Injected for tests; defaults to the request's `ctx.waitUntil`. */
  waitUntil?: ((promise: Promise<unknown>) => void) | null;
  now?: () => number;
}

export interface ChatAnalytics {
  readonly enabled: boolean;
  /** Records the user message. Call once the request is accepted. */
  begin(): void;
  /** Follows an engine's emitter until it ends or errors. */
  observe(emitter: EventEmitter): void;
  /** Records a failure that never reached the emitter, then flushes. */
  fail(error: unknown): void;
}

const NOOP: ChatAnalytics = {
  enabled: false,
  begin() {},
  observe() {},
  fail() {},
};

/** The engines emit failures as `JSON.stringify({ data: message })`; unwrap that. */
const unwrapEngineError = (raw: string): string => {
  try {
    const parsed: unknown = JSON.parse(raw);
    const data = (parsed as { data?: unknown } | null)?.data;
    return typeof data === "string" ? data : raw;
  } catch {
    return raw;
  }
};

const describeFailure = (error: unknown): { message: string; type: string } => {
  const message = error instanceof Error ? error.message : unwrapEngineError(String(error));
  return {
    message: message.slice(0, MAX_ERROR_LENGTH),
    type: error instanceof Error ? error.name : "Error",
  };
};

const getWaitUntil = (): ((promise: Promise<unknown>) => void) | null => {
  try {
    const ctx = getRequestExecutionContext();
    return ctx ? (promise) => ctx.waitUntil(promise) : null;
  } catch {
    return null;
  }
};

/**
 * Creates the per-request tracker. Returns a shared no-op when analytics is
 * not configured, so call sites never branch on it.
 */
export function createChatAnalytics(init: ChatAnalyticsInit): ChatAnalytics {
  if (!init.apiKey && !init.client) return NOOP;
  try {
    return new ChatAnalyticsImpl(init);
  } catch (error) {
    console.error("[agent-analytics] disabled for this request:", describeFailure(error).message);
    return NOOP;
  }
}

class ChatAnalyticsImpl implements ChatAnalytics {
  readonly enabled = true;

  private readonly client: Pick<FetchAmplitudeClient, "track" | "flush">;
  private readonly waitUntil: ((promise: Promise<unknown>) => void) | null;
  private readonly now: () => number;
  private readonly turn: number;
  private readonly traceId: string;
  private readonly isNewSession: boolean;
  private readonly identity: { user_id?: string; device_id?: string };

  private began = false;
  private finished = false;
  private startedAt = 0;
  private toolCalls = 0;
  private toolFailures = 0;
  private tokens: { input?: number; output?: number; total?: number } = {};

  constructor(private readonly init: ChatAnalyticsInit) {
    this.client = init.client ?? new FetchAmplitudeClient(init.apiKey as string);
    this.waitUntil = init.waitUntil !== undefined ? init.waitUntil : getWaitUntil();
    this.now = init.now ?? Date.now;
    const priorUserTurns = (init.history ?? []).filter((turn) => turn?.[0] === "human").length;
    this.turn = priorUserTurns + 1;
    this.isNewSession = (init.history?.length ?? 0) === 0;
    this.traceId = `${init.chatId}-trace-${this.turn}`;
    this.identity = init.userId
      ? { user_id: init.userId }
      : { device_id: `guest-${init.chatId}` };
  }

  begin(): void {
    this.guard(() => {
      if (this.began) return;
      this.began = true;
      this.startedAt = this.now();
      this.client.track({
        ...this.identity,
        event_type: "[Agent] User Message",
        time: this.startedAt,
        event_properties: {
          ...this.baseProperties(),
          focus_mode: this.init.focusMode,
          engine: this.init.engine,
          is_new_session: this.isNewSession,
          history_length: this.init.history?.length ?? 0,
        },
      });
    });
  }

  observe(emitter: EventEmitter): void {
    this.guard(() => {
      emitter.on(AGENT_ANALYTICS_EVENT, (event: AgentAnalyticsEmission) => this.guard(() => this.record(event)));
      emitter.once("end", () => this.guard(() => this.finish()));
      emitter.once("error", (error: unknown) => this.guard(() => this.finish(error)));
    });
  }

  fail(error: unknown): void {
    this.guard(() => {
      if (!this.began) return;
      this.finish(error);
    });
  }

  private record(event: AgentAnalyticsEmission): void {
    if (this.finished || !event) return;
    if (event.type === "usage") {
      this.tokens.input = (this.tokens.input ?? 0) + (event.inputTokens ?? 0);
      this.tokens.output = (this.tokens.output ?? 0) + (event.outputTokens ?? 0);
      this.tokens.total =
        (this.tokens.total ?? 0) +
        (event.totalTokens ?? (event.inputTokens ?? 0) + (event.outputTokens ?? 0));
      return;
    }
    if (event.type === "tool") {
      this.toolCalls += 1;
      if (!event.success) this.toolFailures += 1;
      this.client.track({
        ...this.identity,
        event_type: "[Agent] Tool Call",
        event_properties: {
          ...this.baseProperties(),
          "[Agent] Tool Name": event.toolName,
          "[Agent] Tool Success": event.success,
          "[Agent] Latency Ms": Math.max(0, Math.round(event.latencyMs)),
        },
      });
    }
  }

  private finish(error?: unknown): void {
    if (this.finished) return;
    this.finished = true;
    const failed = error !== undefined;
    const failure = failed ? describeFailure(error) : null;
    const hasTokens = this.tokens.total !== undefined;

    this.client.track({
      ...this.identity,
      event_type: "[Agent] AI Response",
      event_properties: {
        ...this.baseProperties(),
        "[Agent] Model Name": this.init.modelKey,
        "[Agent] Provider": this.init.providerId,
        "[Agent] Latency Ms": Math.max(0, this.now() - this.startedAt),
        "[Agent] Is Streaming": true,
        "[Agent] Is Error": failed,
        ...(failure
          ? { "[Agent] Error Message": failure.message, "[Agent] Error Type": failure.type }
          : {}),
        ...(hasTokens
          ? {
              "[Agent] Input Tokens": this.tokens.input,
              "[Agent] Output Tokens": this.tokens.output,
              "[Agent] Total Tokens": this.tokens.total,
            }
          : {}),
        focus_mode: this.init.focusMode,
        engine: this.init.engine,
        tool_call_count: this.toolCalls,
        tool_failure_count: this.toolFailures,
      },
    });

    const flushing = Promise.resolve(this.client.flush()).catch(() => undefined);
    if (this.waitUntil) this.waitUntil(flushing);
  }

  private baseProperties(): Record<string, unknown> {
    return {
      "[Agent] Session ID": this.init.chatId,
      "[Agent] Trace ID": this.traceId,
      "[Agent] Turn ID": this.turn,
      "[Agent] Agent ID": AGENT_ID,
      "[Agent] Message ID": this.init.messageId,
      "[Agent] SDK Version": "http-api/1.0",
      "[Agent] Runtime": "cloudflare-workers",
      "[Agent] Content Mode": "metadata_only",
    };
  }

  private guard(fn: () => void): void {
    try {
      fn();
    } catch (error) {
      console.error("[agent-analytics] ignored failure:", describeFailure(error).message);
    }
  }
}
