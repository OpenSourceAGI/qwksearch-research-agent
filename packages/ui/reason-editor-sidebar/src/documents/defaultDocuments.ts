/**
 * @module defaultDocuments
 * @description Seed document list for a fresh editor: a single QwkSearch user
 * guide. Hosts that persist notes (localStorage / sync) keep whatever the user
 * creates after this; first-time sessions only see this guide.
 */
import type { Document } from "./DocumentTree";

/** Builds a table from a header row and body rows of plain-text cells. */
function table(header: string[], rows: string[][]): string {
  const cells = (tag: "th" | "td", row: string[]) =>
    `<tr>${row.map((cell) => `<${tag}><p>${cell}</p></${tag}>`).join("")}</tr>`;
  return `<table><tbody>${cells("th", header)}${rows.map((row) => cells("td", row)).join("")}</tbody></table>`;
}

/** Builds a checklist; each item is `[text, checked]`. */
function tasks(items: [string, boolean][]): string {
  return `<ul data-type="taskList">${items
    .map(
      ([text, checked]) =>
        `<li data-type="taskItem" data-checked="${checked}"><p>${text}</p></li>`,
    )
    .join("")}</ul>`;
}

/** Builds a bullet list from inline-HTML items. */
function bullets(items: string[]): string {
  return `<ul>${items.map((item) => `<li><p>${item}</p></li>`).join("")}</ul>`;
}

/**
 * The only document shipped with a fresh QwkSearch / REASON sidebar: a general
 * user guide for the project. Edit it, replace it, or delete it when you start
 * your own notes.
 */
export const defaultDocuments: Document[] = [
  {
    id: "1",
    title: "QwkSearch User Guide",
    content: [
      "<h1>QwkSearch User Guide</h1>",
      "<p>QwkSearch is an open-source research agent: it searches many engines at once, extracts the full text of the top results, answers with clickable citations, and turns what you find into documents in this editor (REASON).</p>",
      "<h2>Quick start</h2>",
      tasks([
        ["Ask a research question on the chat/search home — full sentences work better than keywords", false],
        ["Open a citation to read the source in the reader (articles, PDFs, and YouTube transcripts)", false],
        ["Follow up under the answer, or ask about a single open article", false],
        ["Save quotes while reading; they land in this document's quote list", false],
        ["Use <strong>New Note</strong> here to start your own writing; nest notes by dragging", false],
      ]),
      "<h2>What you can do</h2>",
      bullets([
        "<strong>Multi-engine search</strong> — 100+ sites across categories, merged and ranked",
        "<strong>Full-text grounding</strong> — answers cite extracted page text, not snippets",
        "<strong>Any model</strong> — Claude, GPT, Gemini, Grok, Llama, DeepSeek, or your own OpenAI-compatible endpoint",
        "<strong>Reader &amp; extraction</strong> — clean HTML from URLs, PDFs, uploads, and YouTube",
        "<strong>REASON editor</strong> — nested docs, outline, tabs, AI rewrite, export to Docs / Word / Markdown / HTML",
        "<strong>Apps &amp; integrations</strong> — browser extension, desktop app, VS Code, MCP server, and REST API",
      ]),
      "<h2>This sidebar</h2>",
      bullets([
        "<strong>Nested documents</strong> — folders and notes as deep as you need",
        "<strong>Outline view</strong> — jump to any heading in the open note",
        "<strong>Full-text search</strong> — titles, content, and tags (<code>Ctrl / ⌘ + K</code>)",
        "<strong>Tabs and split view</strong> — work on two notes side by side",
        "<strong>Local first</strong> — notes stay in this browser until you turn on sync",
      ]),
      "<h2>Keyboard shortcuts</h2>",
      table(
        ["Action", "Shortcut"],
        [
          ["Search all notes", "Ctrl / ⌘ + K"],
          ["Bold · Italic · Underline", "Ctrl / ⌘ + B · I · U"],
          ["Checklist", "Ctrl / ⌘ + Shift + 9"],
          ["Slash menu (insert block)", "/ on an empty line"],
          ["Undo · Redo", "Ctrl / ⌘ + Z · Shift + Z"],
        ],
      ),
      "<h2>Where to go next</h2>",
      table(
        ["If you want to", "Try"],
        [
          ["Tune which engines run", "Settings → Search"],
          ["Use your own model keys", "Settings → Providers"],
          ["Call QwkSearch from code", "qwksearch-api-client / the REST API"],
          ["Hand tools to another assistant", "the MCP server"],
          ["Run your own instance", "self-host on Cloudflare Workers or locally"],
        ],
      ),
      "<blockquote><p><strong>Tip:</strong> this is the only starter note. Delete or rename it whenever you like — your real work starts with <strong>New Note</strong>.</p></blockquote>",
      '<p>Docs and live app: <a href="https://qwksearch.com">qwksearch.com</a> · source: <a href="https://github.com/OpenSourceAGI/qwksearch-research-agent">OpenSourceAGI/qwksearch-research-agent</a></p>',
    ].join(""),
    parentId: null,
    children: [],
    isExpanded: true,
    tags: ["guide"],
  },
];
