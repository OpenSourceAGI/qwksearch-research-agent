
## 📦 Packages

Libraries live under category folders that match the sections below
(`packages/search/…`, `packages/extract/…`, `packages/render/…`,
`packages/agents/…`, `packages/ui/…`, `packages/widgets/…`,
`packages/finance/…`, `packages/platform/…`). Package names on npm are
unchanged; only the monorepo path moved. Use the category path
(`packages/extract/extract-pdf`, `packages/extract/extract-pdf/site`, and so
on). Six git-tracked redirects remain so existing Vercel Root Directory
settings still resolve: `ads-in-chat-answers`, `extract-pdf`,
`language-model-training`, `react-weather-forecast`, `domain-rank`, and
`investing`.

### 🔍 Search & Discovery → `packages/search/`

- <a href="https://www.npmx.dev/package/search-web-api"><img src="https://img.shields.io/npm/dm/search-web-api.svg" alt="Monthly Downloads"></a> **search-web-api** — Provides access to 70+ search engines across 10 categories (web, academic, news, images, etc.) plus a scrape/extract API served via a Hono HTTP server. Includes Hugging Face Transformers integration for AI-powered processing.

- **searxng-search-cloudflare** — A deployment configuration for running a private SearXNG metasearch engine proxy in Docker. Aggregates results from multiple search engines without tracking the user, providing a privacy-respecting search backend.

- **search-autocomplete** (workspace-only, not on npm: npm refuses the name, so `research-agent-ui` bundles it) — The QwkSearch search box and its autocomplete: query completion from the single fastest search-engine suggest API (picked by a bundled latency benchmark), site suggestions from a ranked domain list, a React `SearchBox`, dropdown and `useAutocomplete` hook, and a Worker-safe HTTP handler.

- <a href="https://www.npmx.dev/package/domain-rank"><img src="https://img.shields.io/npm/dm/domain-rank.svg" alt="Monthly Downloads"></a> **domain-rank** — Looks up top-ranked domains from the Tranco List and CommonCrawl backlink data to retrieve their human-readable source label, influence rank, and favicon. Useful for search/URL autocomplete, bookmark launchers, and domain reputation scoring.

### 📄 Content Extraction & Citation → `packages/extract/`

- <a href="https://www.npmx.dev/package/extract-webpage"><img src="https://img.shields.io/npm/dm/extract-webpage.svg" alt="Monthly Downloads"></a> **extract-webpage** — Searches, extracts, cites, and outlines web content for a topic using an AI Research Agent. Combines PDF extraction, YouTube transcript extraction, DOM parsing, and LLM-based summarization to produce structured content from arbitrary web pages.

- <a href="https://www.npmx.dev/package/extract-pdf"><img src="https://img.shields.io/npm/dm/extract-pdf.svg" alt="Monthly Downloads"></a> **extract-pdf** — Converts a PDF from a URL or ArrayBuffer into clean HTML with structural tagging including headings, lists, footnotes, and code blocks. Slim by default — PDF.js loads at runtime from the pdfjs-serverless CDN build — with optional OCR via IBM's granite-docling-258M model: run all pages through the frontend JS parser, all through Docling, hybrid (a regex scan flags pages with infographics/tables and OCRs only those), or point at the URL of another docling-compatible processor. Ships the Hono HTTP OCR service in its `server/` folder. Works in Node.js, Cloudflare Workers, and browser environments.

- <a href="https://www.npmx.dev/package/extract-pdf-docling"><img src="https://img.shields.io/npm/dm/pdf-to-html-docling.svg" alt="Monthly Downloads"></a> **extract-pdf-docling** — Converts PDF documents to HTML using IBM's granite-docling-258M AI model via Hugging Face Transformers, preserving layout and structure through OCR. Supports recognition of code, formulas, tables, lists, charts, and figures via a Hono-based HTTP API.

- <a href="https://www.npmx.dev/package/extract-youtube"><img src="https://img.shields.io/npm/dm/extract-youtube.svg" alt="Monthly Downloads"></a> **extract-youtube** — A fast, no-browser, serverless-optimized YouTube transcript extractor that fetches subtitles and captions without requiring a headless browser. Supports multiple output formats (SRT, WebVTT) and runs on edge/serverless platforms.

- <a href="https://www.npmx.dev/package/extract-cite"><img src="https://img.shields.io/npm/dm/extract-cite.svg" alt="Monthly Downloads"></a> **extract-cite** — Cites any webpage: fast regex/metadata extraction of author, date, title and source, plus an LLM pass (OpenRouter by default) that completes the full APA citation, scores confidence per part, flags parts for review, extracts author qualifications, and formats APA, MLA, Chicago, Harvard, IEEE and BibTeX.

- <a href="https://www.npmx.dev/package/extract-name"><img src="https://img.shields.io/npm/dm/extract-name.svg" alt="Monthly Downloads"></a> **extract-name** — Extracts, characterizes, and structures human author names from arbitrary text: tells a person ("Dr. John Doe") from an organization ("The New York Times"), parses name parts (title, first, middle, last, honorific), splits multi-author bylines, and formats APA-style citations. Ships a compact built-in name list by default; the 92k-entry names database (~1.1 MB) loads lazily from a CDN or via the `/full` entry.

- <a href="https://www.npmx.dev/package/extract-refdoc"><img src="https://img.shields.io/npm/dm/extract-refdoc.svg" alt="Monthly Downloads"></a> **extract-refdoc** — turns any PDF, research paper, archive link or text into one shareable `.refdoc.html` file that opens as a full Fumadocs docs site (sidebar, contents, search, references, reader mode, voice) from a CDN-hosted runtime. Formerly paper-to-web / refdoc.

- **ace-bench** — ACE-BENCH (Article & Cite Extraction Benchmark): 50 Vitest fixtures for webpage, PDF and YouTube extraction plus QwkSearch cite search, and research/queries benchmarking over 24 563 Quora+science questions (random-100 sample). Fixture-backed for CI; `ACE_BENCH_LIVE=1` for live URLs/API. Docs at [extract.js.org/docs/ace-bench](https://extract.js.org/docs/ace-bench).

### 🌐 Page Rendering & Scraping → `packages/render/`

- <a href="https://www.npmx.dev/package/html-renderer-api"><img src="https://img.shields.io/npm/dm/html-renderer-api.svg" alt="Monthly Downloads"></a> **html-renderer-api** — A Cloudflare Worker that renders pages with Puppeteer via Browser Rendering. A Durable Object keeps the browser warm and persists cookies per session id, so pages behind a login or a Cloudflare challenge can be scraped, with Swagger UI and an OpenAPI spec on the worker itself.

- **render-url-to-html** — A collection of URL-to-HTML rendering strategies using Cloudflare Browser Rendering, Puppeteer with stealth plugins, and JSDOM. Fetches URLs and returns fully-rendered DOM as HTML, capable of bypassing bot-detection on JavaScript-rendered pages.

- <a href="https://www.npmx.dev/package/notebooklm-api-client"><img src="https://img.shields.io/npm/dm/notebooklm-api-client.svg" alt="Monthly Downloads"></a> **notebooklm-api-client** — A Cloudflare Worker and on-demand Python container that drive Google's NotebookLM, which has no public API. One authenticated POST endpoint covers list/create/ask/summarize/delete, and a Puppeteer login flow captures the Google session for the container. The container sleeps after 5 minutes idle to conserve cost.

### 🤖 AI Agents & Language Models → `packages/agents/`

- <a href="https://www.npmx.dev/package/chat-agent-toolkit"><img src="https://img.shields.io/npm/dm/chat-agent-toolkit.svg" alt="Monthly Downloads"></a> **chat-agent-toolkit** — A multi-provider AI agent toolkit that generates language responses, searches the web, extracts content, and manages memory across 10+ LLM providers. It integrates the Vercel AI SDK, Mastra framework, and MCP protocol to orchestrate research agent workflows.

- <a href="https://www.npmx.dev/package/write-language"><img src="https://img.shields.io/npm/dm/write-language.svg" alt="Monthly Downloads"></a> **write-language** — A multi-provider language generation toolkit using the Vercel AI SDK that generates text responses via 10+ LLM providers including OpenAI, Anthropic, Google, Groq, and more. Provides a unified interface for streaming and non-streaming text generation.

- **language-model-training** — A from-scratch GPT-style transformer implementation built on Tinygrad that trains a next-word-prediction language model with a full Wikipedia pipeline. Ships with a FastAPI control API, Docker Compose orchestration, and a Next.js dashboard for monitoring training jobs.

### ✍️ Editor & Research UI → `packages/ui/`

- <a href="https://www.npmx.dev/package/research-agent-ui"><img src="https://img.shields.io/npm/dm/research-agent-ui.svg" alt="Monthly Downloads"></a> **research-agent-ui** — The chat research agent UI: conversation window, article reader, search config, file uploads, and chat history, along with the shadcn primitives and icons it depends on. Drops into a Next.js app behind a small config/injection surface for auth, branding, and media-search preferences.

- <a href="https://www.npmx.dev/package/react-reason-editor"><img src="https://img.shields.io/npm/dm/react-reason-editor.svg" alt="Monthly Downloads"></a> **reason-editor** — A formatted text editor built on Tiptap and Plate (React), published as `react-reason-editor`, with a toolbar, documents manager, and note outlines. Ships 59 editor extensions on individual subpath exports, 21 locales, remappable shortcuts, drag-and-drop, and collaborative editing via Yjs.

- <a href="https://www.npmx.dev/package/react-reason-editor-sidebar"><img src="https://img.shields.io/npm/dm/react-reason-editor-sidebar.svg" alt="Monthly Downloads"></a> **reason-editor-sidebar** — The REASON editor's file/folder tree, open-tabs panel, outline and split-view menu as a standalone package, published as `react-reason-editor-sidebar`. Includes the file-source layer for local, SSH, S3, R2, B2, Google Docs and Turso backends.

- <a href="https://www.npmx.dev/package/shadcn-app-dock"><img src="https://img.shields.io/npm/dm/shadcn-app-dock.svg" alt="Monthly Downloads"></a> **shadcn-app-dock** — A prop-driven, macOS-style category dock React component with icon magnification on hover and a built-in shadcn theme switcher. Uses Framer Motion for animations and integrates with next-themes for light/dark mode toggling.

- <a href="https://www.npmx.dev/package/shadcn-settings"><img src="https://img.shields.io/npm/dm/shadcn-settings.svg" alt="Monthly Downloads"></a> **shadcn-settings** — A schema-driven settings form renderer built on shadcn/ui. Feed it plain-data field declarations and value/commit callbacks and it renders string, password, textarea, select and switch controls in card, inline or ghost layouts, with custom field types supplied as renderers.

- <a href="https://www.npmx.dev/package/use-voice-control"><img src="https://img.shields.io/npm/dm/use-voice-control.svg" alt="Monthly Downloads"></a> **use-voice-control** — React voice control with speech transcription, vocalization and interruption (STT/TTS/VAD), plus a CLI that reads Markdown and text files aloud to audio files.

### 🧩 Widgets & Add-ons → `packages/widgets/`

- <a href="https://www.npmx.dev/package/trending-news-api"><img src="https://img.shields.io/npm/dm/trending-news-api.svg" alt="Monthly Downloads"></a> **trending-news-api** — A React trending-news widget backed by Wikipedia's daily pageviews joined to The News API through a bundled Cloudflare Worker proxy, with a 10-minute client cache.

- <a href="https://www.npmx.dev/package/use-weather-forecast"><img src="https://img.shields.io/npm/dm/use-weather-forecast.svg" alt="Monthly Downloads"></a> **react-weather-forecast** — A React weather forecast widget using Open-Meteo, published as `use-weather-forecast`. Resolves the viewer's location from explicit coordinates, a bundled Cloudflare geo Worker, or IP geolocation.

- <a href="https://www.npmx.dev/package/education-playlists"><img src="https://img.shields.io/npm/dm/education-playlists.svg" alt="Monthly Downloads"></a> **education-playlists** — Self-paced education playlists organized like a college catalog (category → major → program), seeded from MIT OpenCourseWare with per-item provenance and time estimates. Learners check items off, keep private or public playlists, share by link or invite, and plan a custom playlist with an LLM that asks follow-up questions and turns the answers into searches. Ships the homepage Learn widget and a Worker-safe planner handler.

- <a href="https://www.npmx.dev/package/ads-in-chat-answers"><img src="https://img.shields.io/npm/dm/ads-in-chat-answers.svg" alt="Monthly Downloads"></a> **ads-in-chat-answers** — Sponsored placements for AI chat answers: a labelled product-carousel ad under an answer and one sponsored "Learn more about …" follow-up question, chosen by a relevance-gated, second-price keyword auction that runs after the answer is written. Ships the React components, a self-serve advertiser panel where an LLM proposes the keywords to buy, a Worker-safe handler, and a Vercel demo of how the placements work.

- <a href="https://www.npmx.dev/package/share-img"><img src="https://img.shields.io/npm/dm/share-img.svg" alt="Monthly Downloads"></a> **share-img** — Uploads images to Imgur anonymously by URL, file, or folder and prints the Imgur link for each one. JPEG is converted to PNG. Ships a Node CLI and a local HTTP API with a Scalar demo.

### 📈 Investing & Finance → `packages/finance/`

- <a href="https://www.npmx.dev/package/investing"><img src="https://img.shields.io/npm/dm/investing.svg" alt="Monthly Downloads"></a> **investing** — Investment utilities, trading agents and financial data tools: an Alpaca brokerage client, Yahoo/Finnhub/SEC stock data behind a unified quote service, XGBoost timeseries correlation, a Polymarket sync/analysis layer over Cloudflare D1, and LangGraph bull-vs-bear debate agents. Includes the PredictionAgent prediction-market core on `investing/prediction-agent` — multi-agent event analysis, Kalshi (DFlow) and Polymarket (Dome) data clients, and cross-platform arbitrage detection.

### 🛠️ Platform, API & Docs → `packages/platform/`

- <a href="https://www.npmx.dev/package/qwksearch-api-client"><img src="https://img.shields.io/npm/dm/qwksearch-api-client.svg" alt="Monthly Downloads"></a> **qwksearch-api-client** — An auto-generated TypeScript API client for the QwkSearch platform, built from an OpenAPI specification. Provides typed fetch-based bindings for interacting with the QwkSearch backend API.

- <a href="https://www.npmx.dev/package/qwksearch-mcp-server"><img src="https://img.shields.io/npm/dm/qwksearch-mcp-server.svg" alt="Monthly Downloads"></a> **qwksearch-mcp-server** — An MCP server that exposes web search, page extraction and JavaScript rendering as tools over stdio, so any MCP client — Claude Desktop, Claude Code, or your own — can search and read the web through QwkSearch.

- **qwksearch-help-docs** — The user-facing help documentation served at `/docs` in the web app via Fumadocs. Content is inlined at build time so the docs run on Cloudflare Workers, where there is no filesystem to scan.

- <a href="https://www.npmx.dev/package/legal-terms-privacy-policy"><img src="https://img.shields.io/npm/dm/legal-terms-privacy-policy.svg" alt="Monthly Downloads"></a> **legal-terms-privacy-policy** — A shared Terms of Service and Privacy Policy page as a React component, parameterized by app name, contact address and revision date.
