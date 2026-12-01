/**
 * @fileoverview The one-way channel from the chat engines to Agent Analytics.
 *
 * The engines emit these on the request's own event emitter (`"analytics"`),
 * and `lib/analytics/chat-analytics.ts` listens when it is enabled. Emitting
 * with no listener is a no-op, so the engines need no switch, no import of the
 * analytics client and no knowledge of whether analytics is configured.
 *
 * Metadata only: nothing here carries message text, tool arguments or tool
 * output.
 */

export interface AgentUsageEvent {
  type: "usage";
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}

export interface AgentToolEvent {
  type: "tool";
  toolName: string;
  success: boolean;
  latencyMs: number;
}

export type AgentAnalyticsEmission = AgentUsageEvent | AgentToolEvent;

/** The emitter event name the engines use. */
export const AGENT_ANALYTICS_EVENT = "analytics";

/** Emits an analytics event on an engine's emitter; never throws. */
export function emitAgentAnalytics(
  emitter: { emit(event: string, ...args: unknown[]): unknown },
  event: AgentAnalyticsEmission,
): void {
  try {
    emitter.emit(AGENT_ANALYTICS_EVENT, event);
  } catch {
    // Telemetry must never reach the request path.
  }
}
