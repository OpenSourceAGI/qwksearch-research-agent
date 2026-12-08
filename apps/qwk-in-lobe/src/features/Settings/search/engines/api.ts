/**
 * Client for `/api/search/engines` and `/api/search/engines/status`.
 */

export interface SearchEngineInfo {
  categories: string[];
  description?: null | string;
  domain?: null | string;
  name: string;
}

export type EnginesByCategory = Record<string, SearchEngineInfo[]>;

export class SearchEnginesApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'SearchEnginesApiError';
  }
}

const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const res = await fetch(path, {
    credentials: 'include',
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
    throw new SearchEnginesApiError(body.error || body.message || res.statusText, res.status);
  }

  return (await res.json()) as T;
};

export const fetchEngineCatalog = () =>
  request<{ engines: EnginesByCategory }>('/api/search/engines').then((body) => body.engines ?? {});

export const fetchEnabledEngines = () =>
  request<{ enabledEngines: string[] }>('/api/search/engines/status').then(
    (body) => body.enabledEngines ?? [],
  );

export const saveEnabledEngines = (enabledEngines: string[]) =>
  request<{ enabledEngines: string[] }>('/api/search/engines/status', {
    body: JSON.stringify({ enabledEngines }),
    method: 'POST',
  }).then((body) => body.enabledEngines ?? []);
