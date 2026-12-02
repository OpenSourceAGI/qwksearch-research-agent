import { EventEmitter } from 'node:events';
import { describe, it, expect, vi } from 'vitest';
import { createChatAnalytics, AGENT_ID, type ChatAnalyticsInit } from '../chat-analytics';
import type { AmplitudeHttpEvent } from '../fetch-amplitude-client';

function fakeClient() {
  const events: AmplitudeHttpEvent[] = [];
  const flush = vi.fn().mockResolvedValue(undefined);
  return { events, flush, client: { track: (e: AmplitudeHttpEvent) => void events.push(e), flush } };
}

function setup(overrides: Partial<ChatAnalyticsInit> = {}) {
  const fake = fakeClient();
  const waitUntil = vi.fn();
  let clock = 1_000;
  const analytics = createChatAnalytics({
    apiKey: 'k',
    userId: 'user-1',
    chatId: 'chat-abc123',
    messageId: 'msg-1',
    history: [],
    providerId: 'openrouter',
    modelKey: 'gpt-test',
    focusMode: 'webSearch',
    engine: 'lobe',
    client: fake.client,
    waitUntil,
    now: () => (clock += 250),
    ...overrides,
  });
  return { analytics, waitUntil, ...fake };
}

const byType = (events: AmplitudeHttpEvent[], type: string) => events.filter((e) => e.event_type === type);

describe('createChatAnalytics', () => {
  it('is a no-op without an API key', () => {
    const analytics = createChatAnalytics({
      apiKey: undefined,
      userId: null,
      chatId: 'c',
      history: [],
      providerId: 'p',
      modelKey: 'm',
      focusMode: 'webSearch',
      engine: 'lobe',
    });
    expect(analytics.enabled).toBe(false);
    expect(() => {
      analytics.begin();
      analytics.observe(new EventEmitter());
      analytics.fail(new Error('x'));
    }).not.toThrow();
  });

  it('records the user message, tool calls and one AI response for a turn, then flushes via waitUntil', () => {
    const { analytics, events, flush, waitUntil } = setup();
    const emitter = new EventEmitter();

    analytics.begin();
    analytics.observe(emitter);
    emitter.emit('analytics', { type: 'tool', toolName: 'web.search', success: true, latencyMs: 120.4 });
    emitter.emit('analytics', { type: 'tool', toolName: 'web.crawl', success: false, latencyMs: 30 });
    emitter.emit('analytics', { type: 'usage', inputTokens: 100, outputTokens: 10, totalTokens: 110 });
    emitter.emit('analytics', { type: 'usage', inputTokens: 200, outputTokens: 20 });
    emitter.emit('end');

    expect(events.map((e) => e.event_type)).toEqual([
      '[Agent] User Message',
      '[Agent] Tool Call',
      '[Agent] Tool Call',
      '[Agent] AI Response',
    ]);

    const [user] = byType(events, '[Agent] User Message');
    expect(user.user_id).toBe('user-1');
    expect(user.device_id).toBeUndefined();
    expect(user.event_properties).toMatchObject({
      '[Agent] Session ID': 'chat-abc123',
      '[Agent] Trace ID': 'chat-abc123-trace-1',
      '[Agent] Turn ID': 1,
      '[Agent] Agent ID': AGENT_ID,
      '[Agent] Content Mode': 'metadata_only',
      is_new_session: true,
      focus_mode: 'webSearch',
      engine: 'lobe',
    });

    const tools = byType(events, '[Agent] Tool Call');
    expect(tools[0].event_properties).toMatchObject({
      '[Agent] Tool Name': 'web.search',
      '[Agent] Tool Success': true,
      '[Agent] Latency Ms': 120,
      '[Agent] Trace ID': 'chat-abc123-trace-1',
    });
    expect(tools[1].event_properties).toMatchObject({ '[Agent] Tool Success': false });

    const [response] = byType(events, '[Agent] AI Response');
    expect(response.event_properties).toMatchObject({
      '[Agent] Model Name': 'gpt-test',
      '[Agent] Provider': 'openrouter',
      '[Agent] Is Error': false,
      '[Agent] Input Tokens': 300,
      '[Agent] Output Tokens': 30,
      '[Agent] Total Tokens': 330,
      tool_call_count: 2,
      tool_failure_count: 1,
    });
    expect(response.event_properties?.['[Agent] Latency Ms']).toBeGreaterThan(0);

    expect(flush).toHaveBeenCalledTimes(1);
    expect(waitUntil).toHaveBeenCalledTimes(1);
  });

  it('counts turns from the history and marks follow-ups as part of the same session', () => {
    const { analytics, events } = setup({
      history: [
        ['human', 'first'],
        ['assistant', 'reply'],
        ['human', 'second'],
        ['assistant', 'reply 2'],
      ],
    });
    analytics.begin();

    const [user] = events;
    expect(user.event_properties).toMatchObject({
      '[Agent] Session ID': 'chat-abc123',
      '[Agent] Turn ID': 3,
      '[Agent] Trace ID': 'chat-abc123-trace-3',
      is_new_session: false,
      history_length: 4,
    });
  });

  it('identifies guests by a chat-scoped device id', () => {
    const { analytics, events } = setup({ userId: null });
    analytics.begin();
    expect(events[0].user_id).toBeUndefined();
    expect(events[0].device_id).toBe('guest-chat-abc123');
  });

  it('records an errored AI response when the engine emits an error, unwrapping its JSON envelope', () => {
    const { analytics, events, flush } = setup();
    const emitter = new EventEmitter();
    analytics.begin();
    analytics.observe(emitter);

    emitter.emit('error', JSON.stringify({ data: 'Authentication failed: check your API key.' }));
    emitter.emit('end');

    const responses = byType(events, '[Agent] AI Response');
    expect(responses).toHaveLength(1);
    expect(responses[0].event_properties).toMatchObject({
      '[Agent] Is Error': true,
      '[Agent] Error Message': 'Authentication failed: check your API key.',
    });
    expect(flush).toHaveBeenCalledTimes(1);
  });

  it('records a thrown failure once, truncating the message, and ignores a second terminal event', () => {
    const { analytics, events, flush } = setup();
    const emitter = new EventEmitter();
    analytics.begin();
    analytics.observe(emitter);

    analytics.fail(new TypeError('x'.repeat(500)));
    emitter.emit('end');

    const responses = byType(events, '[Agent] AI Response');
    expect(responses).toHaveLength(1);
    const props = responses[0].event_properties!;
    expect(props['[Agent] Is Error']).toBe(true);
    expect(props['[Agent] Error Type']).toBe('TypeError');
    expect((props['[Agent] Error Message'] as string).length).toBe(200);
    expect(flush).toHaveBeenCalledTimes(1);
  });

  it('ignores fail() when the request was never accepted', () => {
    const { analytics, events, flush } = setup();
    analytics.fail(new Error('boom'));
    expect(events).toHaveLength(0);
    expect(flush).not.toHaveBeenCalled();
  });

  it('never sends message text, tool input or tool output', () => {
    const { analytics, events } = setup({ history: [['human', 'MY SECRET HISTORY'], ['assistant', 'SECRET ANSWER']] });
    const emitter = new EventEmitter();
    analytics.begin();
    analytics.observe(emitter);
    emitter.emit('analytics', {
      type: 'tool',
      toolName: 'web.search',
      success: true,
      latencyMs: 5,
      input: 'MY SECRET QUERY',
      output: 'SECRET PAGE',
    });
    emitter.emit('end');

    const serialized = JSON.stringify(events);
    for (const secret of ['MY SECRET HISTORY', 'SECRET ANSWER', 'MY SECRET QUERY', 'SECRET PAGE']) {
      expect(serialized).not.toContain(secret);
    }
    expect(serialized).not.toContain('$llm_message');
  });

  it('swallows failures from the client and the flush so the request is unaffected', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const waitUntil = vi.fn();
    const analytics = createChatAnalytics({
      apiKey: 'k',
      userId: 'u',
      chatId: 'chat-abc123',
      history: [],
      providerId: 'p',
      modelKey: 'm',
      focusMode: 'webSearch',
      engine: 'lobe',
      waitUntil,
      client: {
        track: () => {
          throw new Error('track exploded');
        },
        flush: () => Promise.reject(new Error('flush exploded')),
      },
    });
    const emitter = new EventEmitter();

    expect(() => {
      analytics.begin();
      analytics.observe(emitter);
      emitter.emit('analytics', { type: 'tool', toolName: 't', success: true, latencyMs: 1 });
      emitter.emit('end');
    }).not.toThrow();

    expect(error).toHaveBeenCalled();
  });
});
