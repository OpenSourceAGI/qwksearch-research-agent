import { describe, it, expect, vi } from 'vitest';
import { AMPLITUDE_HTTP_API_URL, FetchAmplitudeClient } from '../fetch-amplitude-client';

describe('FetchAmplitudeClient', () => {
  it('posts every queued event in one HTTP V2 request, then empties the buffer', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const client = new FetchAmplitudeClient('key-123');
    client.track({ event_type: '[Agent] User Message', user_id: 'u1' });
    client.track({ event_type: '[Agent] AI Response', user_id: 'u1', time: 5, insert_id: 'fixed' });
    expect(client.pending).toBe(2);

    await client.flush();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(AMPLITUDE_HTTP_API_URL);
    expect(init.method).toBe('POST');
    const body = JSON.parse(init.body);
    expect(body.api_key).toBe('key-123');
    expect(body.events.map((e: any) => e.event_type)).toEqual(['[Agent] User Message', '[Agent] AI Response']);
    expect(typeof body.events[0].time).toBe('number');
    expect(typeof body.events[0].insert_id).toBe('string');
    expect(body.events[1]).toMatchObject({ time: 5, insert_id: 'fixed' });
    expect(client.pending).toBe(0);
  });

  it('does not call fetch when nothing is queued', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await new FetchAmplitudeClient('k').flush();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('logs and drops events when the network fails, without rejecting', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const client = new FetchAmplitudeClient('k');
    client.track({ event_type: 'x', user_id: 'u' });

    await expect(client.flush()).resolves.toBeUndefined();

    expect(error).toHaveBeenCalledWith(expect.stringContaining('flush failed'), 'offline');
    expect(client.pending).toBe(0);
  });

  it('logs and drops events when Amplitude answers with an error status', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('no', { status: 400 })));
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const client = new FetchAmplitudeClient('k');
    client.track({ event_type: 'x', user_id: 'u' });

    await expect(client.flush()).resolves.toBeUndefined();

    expect(error).toHaveBeenCalledWith(expect.stringContaining('HTTP 400'));
  });
});
