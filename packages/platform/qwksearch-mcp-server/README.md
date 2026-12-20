# qwksearch-mcp-server

<p>
    <a href="https://www.npmx.dev/package/qwksearch-mcp-server"><img src="https://img.shields.io/npm/v/qwksearch-mcp-server.svg" alt="npm version" /></a>
    <a href="https://www.npmx.dev/package/qwksearch-mcp-server"><img src="https://img.shields.io/npm/dm/qwksearch-mcp-server.svg" alt="NPM Monthly Downloads" /></a>
    <a href="https://qwksearch.com/docs/mcp-server"><img src="https://img.shields.io/badge/Docs-blue?logo=ReadTheDocs&logoColor=white" alt="Documentation" /></a>
    <a href="https://modelcontextprotocol.io"><img src="https://img.shields.io/badge/MCP-stdio-000000" alt="MCP over stdio" /></a>
    <img src="https://img.shields.io/badge/Bun-14151A?logo=bun&logoColor=white" alt="Bun" />
</p>

<!-- skills:install:start -->
**🤖 Agent skill** — `npx skills@latest add https://github.com/OpenSourceAGI/qwksearch-research-agent --skill qwksearch-mcp-server` ([what it covers](../../skills/qwksearch-mcp-server/SKILL.md))
<!-- skills:install:end -->

Give any [Model Context Protocol](https://modelcontextprotocol.io) client the
ability to **search the web, read pages, and render JavaScript-heavy sites**,
using the same engines that power [QwkSearch](https://qwksearch.com).

It is a small stdio server that exposes three tools:

| Tool | What it does | Needs a key? |
| --- | --- | --- |
| [`web_search`](#web_search) | Metasearch across 75+ engines in 12 categories (news, academic, videos, code, …) and return a numbered list of titles, URLs, snippets and the engines each result came from. | No |
| [`extract_page`](#extract_page) | Turn a web page, PDF or YouTube video into clean readable text, with title, author, date, word count, readability and a ready-made citation. | No |
| [`render_page_with_javascript`](#render_page_with_javascript) | Load a page in a real headless browser (Cloudflare Browser Rendering) for SPAs and bot-protected sites that a plain fetch can't read. | `SCRAPER_API_KEY` |

Search and extraction run **in-process**: no QwkSearch account, no API key and
no hosted service are needed for them. Only JavaScript rendering calls out to a
remote renderer.

Works with Claude Desktop, Claude Code, Cursor, Windsurf, VS Code, the MCP
Inspector, or an agent you build yourself with an MCP client SDK.

## Requirements

- **[Bun](https://bun.sh) on your `PATH`.** The package ships TypeScript and its
  `qwksearch-mcp` binary starts with `#!/usr/bin/env bun`. There is no compiled
  `dist/`, so plain Node cannot run it. (`npx` works too, as long as `bun` is
  installed, because the shebang hands the file to Bun.)
- Outbound internet access, for the search engines and the pages you extract.

## Quick start

Nothing to install up front; `bunx` fetches the package the first time a client
launches it:

```bash
bunx qwksearch-mcp-server
```

The process then waits silently on stdin for JSON-RPC messages. That is
expected: it is meant to be launched by an MCP client, not used interactively.
Use the [MCP Inspector](#try-it-with-the-mcp-inspector) to poke at it by hand.

To install it globally instead (puts `qwksearch-mcp` on your `PATH`):

```bash
bun add -g qwksearch-mcp-server
qwksearch-mcp
```

## Connect it to a client

Every client below runs the same command. `SCRAPER_API_KEY` is optional: leave
the `env` block out and `web_search` and `extract_page` still work, while
`render_page_with_javascript` answers that it is unavailable.

### Claude Desktop

Open **Settings → Developer → Edit Config** (or edit
`claude_desktop_config.json` directly: `~/Library/Application Support/Claude/`
on macOS, `%APPDATA%\Claude\` on Windows) and add:

```json
{
  "mcpServers": {
    "qwksearch": {
      "command": "bunx",
      "args": ["qwksearch-mcp-server"],
      "env": {
        "SCRAPER_API_KEY": "your-key"
      }
    }
  }
}
```

Restart Claude Desktop. The three tools appear under the tools (🔨) menu.

> If Claude Desktop reports `spawn bunx ENOENT`, it can't see Bun on the `PATH`
> it was launched with. Use the absolute path instead, e.g.
> `"command": "/Users/you/.bun/bin/bunx"` (find it with `which bunx`).

### Claude Code

```bash
claude mcp add qwksearch -- bunx qwksearch-mcp-server

# with JavaScript rendering enabled
claude mcp add qwksearch -e SCRAPER_API_KEY=your-key -- bunx qwksearch-mcp-server

# share it with everyone working in the repo (writes .mcp.json)
claude mcp add qwksearch --scope project -- bunx qwksearch-mcp-server
```

Check it with `claude mcp list`, or `/mcp` inside a session.

### Cursor, Windsurf and other JSON-configured clients

Cursor (`~/.cursor/mcp.json` or `.cursor/mcp.json` in a project), Windsurf
(`~/.codeium/windsurf/mcp_config.json`) and most other clients take the same
`mcpServers` block as Claude Desktop above.

### VS Code

In `.vscode/mcp.json`:

```json
{
  "servers": {
    "qwksearch": {
      "type": "stdio",
      "command": "bunx",
      "args": ["qwksearch-mcp-server"],
      "env": { "SCRAPER_API_KEY": "your-key" }
    }
  }
}
```

### Your own agent

```ts
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const client = new Client({ name: "my-agent", version: "1.0.0" });
await client.connect(
  new StdioClientTransport({
    command: "bunx",
    args: ["qwksearch-mcp-server"],
    env: { ...process.env, SCRAPER_API_KEY: process.env.SCRAPER_API_KEY ?? "" },
  }),
);

const { tools } = await client.listTools();
const result = await client.callTool({
  name: "web_search",
  arguments: { query: "model context protocol", category: "it" },
});
console.log(result.content[0].text);
```

### Try it with the MCP Inspector

```bash
bunx @modelcontextprotocol/inspector bunx qwksearch-mcp-server
```

This opens a browser UI where you can list the tools, fill in their arguments
and see the raw responses.

## Tools

Every tool returns **one text block** of pre-formatted plain text, written to be
read by a model. Only the first argument of each tool is required; the rest
have defaults and can be left out.

Failures never crash the server. A failed search, an unreadable page or a
renderer error comes back as a normal result with `isError: true` and a
message the model can read and act on (for example, retry `extract_page` with a
longer `timeout`, or fall back to `render_page_with_javascript`).

### `web_search`

> Search the web for information on any topic. Returns relevant search results
> with titles, descriptions, and URLs from 75+ search engines across 10
> categories.

Backed by [`search-web-api`](../search-web-api), which queries many engines in
parallel, merges duplicate results and tracks engine health. Engines that keep
failing are skipped automatically. One search instance is created on the first
call and reused for the life of the process.

| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `query` | string | *required* | The search query. |
| `category` | enum | `general` | `general`, `news`, `videos`, `images`, `science`, `files`, `it`, `academic`, `torrents`, `social`, `maps` or `shopping`. |
| `page` | number | `1` | Result page. |

Example output (abridged):

```text
Search results for "model context protocol" (general):

1. Introduction - Model Context Protocol
   URL: https://modelcontextprotocol.io/introduction
   MCP is an open protocol that standardizes how applications provide context to LLMs…
   Sources: google, bing, duckduckgo

2. …

Found 20 results.
```

An empty result set is not an error: the tool answers
`No search results found for "…"`. Some categories (`science`, `files`) have
few or no engines behind them, so try `general` or `academic` if one comes
back empty.

### `extract_page`

> Extract content from a web page, PDF, or YouTube video. Uses Mozilla
> Readability and Postlight Mercury algorithms with 100+ custom adapters.
> Returns structured content with title, author, date, and citation.

Backed by [`extract-webpage`](../extract-webpage). It picks the right path for
the URL: article extraction for HTML pages, text extraction for PDFs, and the
transcript for YouTube links (Word `.docx` files work too). Links and image sources are always made
absolute.

| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `url` | string | *required* | Page, PDF or YouTube URL to read. |
| `images` | boolean | `true` | Keep images in the content. |
| `links` | boolean | `true` | Keep links in the content. |
| `formatting` | boolean | `true` | Keep headings, lists and emphasis. Set `false` for plainer text. |
| `timeout` | number | `10` | HTTP timeout, in **seconds**. |

The response is a metadata header followed by the content (HTML). A header line
only appears when that field was found. For example:

```text
Content extracted from: https://example.org/article

Title: How Readability Scores Work
Author: Jane Doe
Date: 2025-03-14
Source: Example News
Word Count: 1840
Sentences: 96
Reading Time: 8 min
Readability: 58/100 Fairly Difficult (10th and 11th grade)
Citation: Doe, J. (2025, March 14). How readability scores work. Example News. https://example.org/article

Content:
<p>…</p>
```

### `render_page_with_javascript`

> Render a web page with full JavaScript execution using Cloudflare Browser
> Rendering. Use for JavaScript-heavy sites (SPAs, React apps) or pages behind
> bot protection. Slower but more complete than extract_page.

Sends the URL to a renderer service
(`POST {SCRAPER_URL}/api/render`, authorized with `Bearer SCRAPER_API_KEY`).
That service is [`html-renderer-api`](../html-renderer-api), which you can
deploy to your own Cloudflare account. Images are blocked to keep renders
fast, and CAPTCHA bypass is requested.

| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `url` | string | *required* | Page to render. |
| `wait` | number | `0` | Extra time to wait after the page loads, in ms. |
| `timeout` | number | `30000` | Overall render timeout, in ms. |
| `waitUntil` | enum | `networkidle2` | When navigation counts as done: `domcontentloaded`, `load`, `networkidle0` or `networkidle2`. |

```text
Page rendered: https://example.com/app
Title: Example App
Load Time: 2310ms

<html>…</html>
```

Without `SCRAPER_API_KEY` the tool does not attempt a request and answers
`render_page_with_javascript is unavailable: SCRAPER_API_KEY environment
variable not set.`

## Environment variables

Set these in the client's `env` block, not only in your shell: MCP clients
start the server with their own environment.

| Variable | Required | Default | Used by |
| --- | --- | --- | --- |
| `SCRAPER_API_KEY` | Only for JavaScript rendering | — | `render_page_with_javascript`. Bearer token for the renderer. |
| `SCRAPER_URL` | No | `https://scraper.qwksearch.workers.dev` | `render_page_with_javascript`. Point it at your own `html-renderer-api` deployment. |

`web_search` and `extract_page` read no environment variables.

## How it works

```text
MCP client ──stdin/stdout (JSON-RPC)──▶ qwksearch-mcp
                                          ├─ web_search ───────────▶ search-web-api   (in-process)
                                          ├─ extract_page ─────────▶ extract-webpage  (in-process)
                                          └─ render_page_with_js ──▶ POST {SCRAPER_URL}/api/render
```

- **Transport:** stdio only. The server identifies itself as `qwksearch` and
  advertises the `tools` capability. It has no resources or prompts, and no
  HTTP/SSE endpoint.
- **Clean stdout:** over stdio, stdout carries the protocol itself. The search
  and extraction libraries log progress with `console.log`, so the server
  redirects `console.log`, `console.info` and `console.debug` to **stderr**
  before anything else loads. Those logs show up in your client's MCP log
  (Claude Desktop: `~/Library/Logs/Claude/mcp-server-qwksearch.log`), not in the
  protocol stream.
- **Auth:** none on the server itself. It runs as a local child process of your
  client, with your user's permissions.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Server exits immediately, or `spawn bunx ENOENT` | Bun isn't on the `PATH` your client uses. Install Bun, or set `command` to the absolute path of `bunx`. |
| `render_page_with_javascript is unavailable: SCRAPER_API_KEY …` | Add `SCRAPER_API_KEY` to the client's `env` block and restart the client. |
| `Render failed: …` with an unauthorized body | The key doesn't match the renderer's `SCRAPER_API_KEY`. Check `SCRAPER_URL` points at the deployment the key belongs to. |
| `No search results found` for a normal query | The machine may be blocking outbound requests to search engines (corporate proxy, sandbox). Also try `category: "general"`. |
| `Could not extract content from "…"` | Raise `timeout`, or use `render_page_with_javascript` for pages that need JavaScript or block bots. |
| A tool change doesn't show up | Clients start stdio servers once per session. Restart the client. |

## Development

The package lives in the
[`qwksearch-research-agent`](https://github.com/OpenSourceAGI/qwksearch-research-agent)
monorepo and depends on its sibling `search-web-api` and `extract-webpage`
packages through `workspace:*`.

```bash
git clone https://github.com/OpenSourceAGI/qwksearch-research-agent
cd qwksearch-research-agent
bun install

# extract-webpage loads these siblings through their built dist/
for p in extract-cite extract-youtube extract-pdf; do (cd packages/extract/$p && bun run build); done

cd packages/platform/qwksearch-mcp-server
bun run start          # run the server on stdio
bun run dev            # same, restarting on file changes
bun run test           # Vitest
bun run test:coverage  # Vitest with v8 coverage
```

Point a client at your checkout instead of the published package:

```json
{
  "mcpServers": {
    "qwksearch-dev": {
      "command": "bun",
      "args": ["run", "/absolute/path/to/qwksearch-research-agent/packages/platform/qwksearch-mcp-server/bin/qwksearch-mcp.ts"]
    }
  }
}
```

### Layout

```text
bin/qwksearch-mcp.ts        # the published binary; imports src/index.ts
src/index.ts                # creates the McpServer, registers the tools, connects stdio
src/lib/stdout-guard.ts     # sends console.log/info/debug to stderr
src/lib/search-instance.ts  # one shared search-web-api Search instance
src/tools/web-search.ts     # web_search
src/tools/extract-page.ts   # extract_page
src/tools/render-page.ts    # render_page_with_javascript
test/                       # unit tests per tool + an SDK round-trip test
```

### Adding a tool

1. Create `src/tools/<name>.ts` exporting `register<Name>Tool(server)`, which
   calls `server.registerTool(name, { description, inputSchema }, handler)`.
2. Write `inputSchema` as `z.object({ … })`, not a bare shape. The SDK wraps a
   bare shape with its own copy of zod, and when that copy differs from this
   package's, optional fields with defaults are rejected whenever a client
   leaves them out.
3. Catch errors in the handler and return
   `{ content: [{ type: "text", text }], isError: true }`. A thrown error ends
   the client's session.
4. Register it in `src/index.ts`, add tests under `test/`, and document it in
   this README and in [`skills/qwksearch-mcp-server`](../../skills/qwksearch-mcp-server/SKILL.md).

Tool names and parameters are the public API: renaming one breaks every client
config that refers to it.

## Related packages

- [`search-web-api`](../search-web-api): the metasearch engine behind `web_search`.
- [`extract-webpage`](../extract-webpage): the extractor behind `extract_page`.
- [`html-renderer-api`](../html-renderer-api): the browser renderer behind `render_page_with_javascript`.
- [`chat-agent-toolkit`](../chat-agent-toolkit): the opposite direction, letting QwkSearch's own agent call MCP servers you register.

## License

PROSPER — see the repository's [`LICENSE.md`](../../LICENSE.md).
