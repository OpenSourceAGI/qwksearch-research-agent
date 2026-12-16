import { beforeEach, describe, expect, it, vi } from 'vitest';

import { OctenImpl } from './index';

describe('OctenImpl', () => {
  beforeEach(() => {
    process.env.OCTEN_API_KEY = 'test-octen-api-key';
    vi.restoreAllMocks();
  });

  it('maps Octen results into the uniform search shape', async () => {
    globalThis.fetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          code: 0,
          data: {
            results: [
              {
                highlight: 'snippet',
                title: 'Hello',
                url: 'https://example.com/hello',
              },
            ],
          },
          msg: 'success',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    ) as any;

    const impl = new OctenImpl();
    const result = await impl.query('hello');

    expect(result.results).toHaveLength(1);
    expect(result.results[0]).toMatchObject({
      content: 'snippet',
      engines: ['octen'],
      title: 'Hello',
      url: 'https://example.com/hello',
    });
    expect(globalThis.fetch).toHaveBeenCalledWith(
      'https://api.octen.ai/search',
      expect.objectContaining({
        headers: expect.objectContaining({ 'x-api-key': 'test-octen-api-key' }),
        method: 'POST',
      }),
    );
  });

  it('prefers a constructor apiKey over the env fallback', async () => {
    globalThis.fetch = vi.fn(async () =>
      new Response(JSON.stringify({ code: 0, data: { results: [] } }), { status: 200 }),
    ) as any;

    const impl = new OctenImpl({ apiKey: 'user-key' });
    await impl.query('q');

    expect(globalThis.fetch).toHaveBeenCalledWith(
      'https://api.octen.ai/search',
      expect.objectContaining({
        headers: expect.objectContaining({ 'x-api-key': 'user-key' }),
      }),
    );
  });

  it('throws when Octen returns a non-OK status', async () => {
    globalThis.fetch = vi.fn(async () =>
      new Response('Invalid API Key', { status: 401, statusText: 'Unauthorized' }),
    ) as any;

    const impl = new OctenImpl();
    await expect(impl.query('q')).rejects.toMatchObject({
      message: expect.stringContaining('Octen request failed'),
    });
  });
});
