/**
 * @vitest-environment node
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../qwksearch/session', () => ({
  UnauthorizedError: class UnauthorizedError extends Error {},
  requireUserId: vi.fn(async () => 'user_test'),
  unauthorizedResponse: () => Response.json({ message: 'Unauthorized' }, { status: 401 }),
}));

vi.mock('@/server/services/search/impls/qwksearch/searchPreferences', () => ({
  loadUserSearchOverrides: vi.fn(async () => ({})),
  saveUserSearchOverrides: vi.fn(async (_userId: string, overrides: unknown) => overrides),
}));

import { requireUserId } from '../../qwksearch/session';
import {
  loadUserSearchOverrides,
  saveUserSearchOverrides,
} from '@/server/services/search/impls/qwksearch/searchPreferences';

import { enginesApp } from './engines';

describe('enginesApp', () => {
  beforeEach(() => {
    vi.mocked(requireUserId).mockResolvedValue('user_test');
    vi.mocked(loadUserSearchOverrides).mockResolvedValue({});
    vi.mocked(saveUserSearchOverrides).mockImplementation(async (_id, overrides) => overrides as any);
  });

  it('serves the search-web-api engine catalog without auth', async () => {
    const response = await enginesApp.request('http://localhost/api/search/engines');
    expect(response.status).toBe(200);
    const body = (await response.json()) as { engines: Record<string, { name: string }[]> };
    expect(body.engines.general?.some((engine) => engine.name === 'brave')).toBe(true);
    expect(body.engines.academic?.some((engine) => engine.name === 'arxiv')).toBe(true);
  });

  it('reads enabled engines from the user search overrides', async () => {
    vi.mocked(loadUserSearchOverrides).mockResolvedValue({ enabledEngines: ['brave', 'arxiv'] });
    const response = await enginesApp.request('http://localhost/api/search/engines/status');
    expect(response.status).toBe(200);
    const body = (await response.json()) as { enabledEngines: string[] };
    expect(body.enabledEngines).toEqual(['brave', 'arxiv']);
  });

  it('saves a validated enabled-engine set', async () => {
    const response = await enginesApp.request('http://localhost/api/search/engines/status', {
      body: JSON.stringify({ enabledEngines: ['brave', 'not-a-real-engine', 'arxiv'] }),
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
    });
    expect(response.status).toBe(200);
    expect(saveUserSearchOverrides).toHaveBeenCalledWith(
      'user_test',
      expect.objectContaining({ enabledEngines: ['brave', 'arxiv'] }),
    );
    const body = (await response.json()) as { enabledEngines: string[] };
    expect(body.enabledEngines).toEqual(['brave', 'arxiv']);
  });
});
