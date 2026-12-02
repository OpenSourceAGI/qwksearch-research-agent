/**
 * @fileoverview A fetch-only Amplitude HTTP V2 client for the Cloudflare Worker.
 *
 * `@amplitude/ai` cannot be bundled into a Worker: it imports `node:async_hooks`,
 * `node:module` and `node:crypto`, and `@amplitude/analytics-node` needs Node's
 * `http`. The package's own guidance for Workers is to build the `[Agent]`
 * events by hand and POST them with `fetch` — this is that transport. It
 * imports nothing from either package, so the Worker bundle stays free of them.
 *
 * Create one per request (Workers have no useful process-wide singleton) and
 * flush it through `ctx.waitUntil`. `flush()` never rejects: telemetry that
 * fails is logged and dropped.
 *
 * @see https://www.docs.developers.amplitude.com/analytics/apis/http-v2-api/
 */

export const AMPLITUDE_HTTP_API_URL = "https://api2.amplitude.com/2/httpapi";

/** How long a flush may take before it is abandoned. */
const FLUSH_TIMEOUT_MS = 5_000;

export interface AmplitudeHttpEvent {
  event_type: string;
  user_id?: string;
  device_id?: string;
  time?: number;
  insert_id?: string;
  event_properties?: Record<string, unknown>;
  user_properties?: Record<string, unknown>;
}

export class FetchAmplitudeClient {
  private buffer: AmplitudeHttpEvent[] = [];

  constructor(
    private readonly apiKey: string,
    private readonly endpoint: string = AMPLITUDE_HTTP_API_URL,
  ) {}

  /** Number of events waiting for the next flush. */
  get pending(): number {
    return this.buffer.length;
  }

  /** Queues an event. `time` and `insert_id` (the dedup key) are filled in when absent. */
  track(event: AmplitudeHttpEvent): void {
    this.buffer.push({
      time: Date.now(),
      insert_id: globalThis.crypto.randomUUID(),
      ...event,
    });
  }

  /** Sends everything queued so far in one request. Resolves even when the send fails. */
  async flush(): Promise<void> {
    if (this.buffer.length === 0) return;
    const events = this.buffer.splice(0);
    try {
      const response = await fetch(this.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "*/*" },
        body: JSON.stringify({ api_key: this.apiKey, events }),
        signal: AbortSignal.timeout(FLUSH_TIMEOUT_MS),
      });
      if (!response.ok) {
        console.error(`[agent-analytics] flush rejected: HTTP ${response.status} (${events.length} events dropped)`);
      }
    } catch (error) {
      console.error(
        `[agent-analytics] flush failed (${events.length} events dropped):`,
        error instanceof Error ? error.message : String(error),
      );
    }
  }
}
