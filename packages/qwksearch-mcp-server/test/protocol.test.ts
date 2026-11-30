import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';

// These tests go through the real SDK (not the fake server), because the bug
// they guard against lives in the SDK's argument validation: a raw zod shape is
// wrapped in the SDK's *own* zod copy, which rejects this package's
// `.optional().default()` fields as "expected nonoptional" whenever a client
// leaves them out. Every tool's optional inputs must be omittable.

const search = vi.fn();
vi.mock('../src/lib/search-instance.js', () => ({
  getSearchInstance: () => ({ search }),
}));

const extractContent = vi.fn();
vi.mock('extract-webpage/url-to-content/url-to-content', () => ({ extractContent }));

const { registerWebSearchTool } = await import('../src/tools/web-search.js');
const { registerExtractPageTool } = await import('../src/tools/extract-page.js');
const { registerRenderPageTool } = await import('../src/tools/render-page.js');

async function connect() {
  const server = new McpServer({ name: 'qwksearch', version: 'test' });
  registerWebSearchTool(server);
  registerExtractPageTool(server);
  registerRenderPageTool(server);

  const [serverTransport, clientTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  const client = new Client({ name: 'test-client', version: '0' });
  await client.connect(clientTransport);
  return client;
}

describe('MCP protocol round-trip', () => {
  beforeEach(() => {
    search.mockReset();
    extractContent.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('lists the three tools with only their required inputs marked required', async () => {
    const client = await connect();
    const { tools } = await client.listTools();

    const byName = Object.fromEntries(tools.map((t) => [t.name, t.inputSchema.required]));
    expect(byName).toEqual({
      web_search: ['query'],
      extract_page: ['url'],
      render_page_with_javascript: ['url'],
    });
  });

  it('web_search accepts a bare query and applies the defaults', async () => {
    search.mockResolvedValue([{ title: 'A result', url: 'https://example.com' }]);
    const client = await connect();

    const result: any = await client.callTool({ name: 'web_search', arguments: { query: 'espresso' } });

    expect(result.isError).toBeFalsy();
    expect(search).toHaveBeenCalledWith('espresso', 1, undefined, ['general']);
  });

  it('extract_page accepts a bare url and applies the defaults', async () => {
    extractContent.mockResolvedValue({ title: 'Article' });
    const client = await connect();

    const result: any = await client.callTool({ name: 'extract_page', arguments: { url: 'https://example.com' } });

    expect(result.isError).toBeFalsy();
    expect(extractContent).toHaveBeenCalledWith('https://example.com', {
      images: true,
      links: true,
      formatting: true,
      absoluteURLs: true,
      timeout: 10,
    });
  });

  it('render_page_with_javascript accepts a bare url and applies the defaults', async () => {
    vi.stubEnv('SCRAPER_API_KEY', 'key');
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ html: '<p>hi</p>' })));
    vi.stubGlobal('fetch', fetchMock);
    const client = await connect();

    const result: any = await client.callTool({
      name: 'render_page_with_javascript',
      arguments: { url: 'https://example.com' },
    });

    expect(result.isError).toBeFalsy();
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body).toMatchObject({ url: 'https://example.com', wait: 0, timeout: 30000, waitUntil: 'networkidle2' });
  });
});
