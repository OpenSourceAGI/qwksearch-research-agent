/**
 * @fileoverview Unit tests for the Workers-only NotebookLM demo shell.
 */
import { describe, expect, it } from 'vitest';
import demoShell from '../src/demo-shell';

const TOKEN = 'shell-token';

function get(path: string) {
  return demoShell.fetch(new Request(`https://demo.example${path}`), {
    API_TOKEN: TOKEN,
  });
}

function post(body: unknown, token: string | null = TOKEN) {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (token !== null) headers.authorization = `Bearer ${token}`;
  return demoShell.fetch(
    new Request('https://demo.example/', {
      method: 'POST',
      headers,
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
    { API_TOKEN: TOKEN },
  );
}

describe('demo-shell GET routes', () => {
  it('answers OPTIONS with CORS headers', async () => {
    const res = await demoShell.fetch(
      new Request('https://demo.example/', { method: 'OPTIONS' }),
      {},
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('access-control-allow-origin')).toBe('*');
  });

  it('serves info, admin HTML, docs HTML, and 404 JSON', async () => {
    const info = await get('/');
    expect(info.status).toBe(200);
    expect(await info.json()).toMatchObject({
      service: 'notebooklm-api-demo',
      mode: 'workers-shell',
    });

    const admin = await get('/admin');
    expect(admin.headers.get('content-type')).toContain('text/html');
    expect(await admin.text()).toContain('NotebookLM admin');

    const docs = await get('/docs');
    expect(await docs.text()).toContain('NotebookLM API docs');

    const missing = await get('/nope');
    expect(missing.status).toBe(404);
  });
});

describe('demo-shell POST guards', () => {
  it('rejects bad methods, missing token secret, and bad auth', async () => {
    const method = await demoShell.fetch(
      new Request('https://demo.example/', { method: 'PUT' }),
      { API_TOKEN: TOKEN },
    );
    expect(method.status).toBe(405);

    const noSecret = await demoShell.fetch(
      new Request('https://demo.example/', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${TOKEN}`,
        },
        body: JSON.stringify({ action: 'list' }),
      }),
      {},
    );
    expect(noSecret.status).toBe(503);

    const unauthorized = await post({ action: 'list' }, 'wrong');
    expect(unauthorized.status).toBe(401);
  });

  it('validates JSON and action, then returns 501 for known actions', async () => {
    expect((await post('{')).status).toBe(400);
    expect((await post({})).status).toBe(400);
    expect((await post({ action: 'explode' })).status).toBe(400);

    const res = await post({ action: 'list' });
    expect(res.status).toBe(501);
    expect(await res.json()).toMatchObject({
      mode: 'workers-shell',
      action: 'list',
    });
  });
});
