/**
 * Search Sources catalog + per-user enabled-engine prefs.
 *
 * - `GET  /api/search/engines`        catalog grouped by registry category
 * - `GET  /api/search/engines/status` enabled engine names for the signed-in user
 * - `POST /api/search/engines/status` replace the enabled set
 *
 * Catalog metadata comes from `engineCatalog.ts` (search-web-api ALL_ENGINES
 * without adapter `fn`s). Persistence reuses `UserSearchOverrides.enabledEngines`
 * so the Search & Sources pane and this status API stay one document.
 */
import { Hono } from 'hono';

import { SEARCH_ENGINE_CATALOG } from '@/server/services/search/impls/qwksearch/engineCatalog';
import {
  loadUserSearchOverrides,
  saveUserSearchOverrides,
} from '@/server/services/search/impls/qwksearch/searchPreferences';
import { normalizeEnabledEngines } from '@/server/services/search/impls/qwksearch/searchSettings';

import { requireUserId, UnauthorizedError, unauthorizedResponse } from '../../qwksearch/session';

export const enginesApp = new Hono();

const handle = async (fn: () => Promise<Response>): Promise<Response> => {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof UnauthorizedError) return unauthorizedResponse();
    console.error('[qwksearch] search engines error:', error);
    return Response.json({ message: 'An error has occurred.' }, { status: 500 });
  }
};

enginesApp.get('/api/search/engines', () =>
  Response.json({ engines: SEARCH_ENGINE_CATALOG }),
);

enginesApp.get('/api/search/engines/status', (c) =>
  handle(async () => {
    const userId = await requireUserId(c.req.raw.headers);
    const overrides = await loadUserSearchOverrides(userId);
    return Response.json({ enabledEngines: overrides.enabledEngines ?? [] });
  }),
);

enginesApp.post('/api/search/engines/status', (c) =>
  handle(async () => {
    const userId = await requireUserId(c.req.raw.headers);

    let payload: unknown;
    try {
      payload = await c.req.json();
    } catch {
      return Response.json({ message: 'Request body must be JSON' }, { status: 400 });
    }

    const enabledEngines = normalizeEnabledEngines(
      (payload as { enabledEngines?: unknown })?.enabledEngines,
    );

    const existing = await loadUserSearchOverrides(userId);
    const next = { ...existing };
    if (enabledEngines?.length) next.enabledEngines = enabledEngines;
    else delete next.enabledEngines;

    const saved = await saveUserSearchOverrides(userId, next);
    return Response.json({ enabledEngines: saved.enabledEngines ?? [] });
  }),
);

export default enginesApp;
