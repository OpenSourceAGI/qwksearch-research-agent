/**
 * Over stdio, stdout *is* the MCP protocol: every line on it must be a
 * JSON-RPC message. `search-web-api` and `extract-webpage` log progress with
 * `console.log` (e.g. `Search "…": 0 results…`), and one such line on stdout
 * corrupts the stream the client is parsing. Route the stdout-bound console
 * methods to stderr, where MCP clients collect server logs.
 *
 * Imported first by `src/index.ts`, before any tool module, so nothing that
 * logs at import time slips through.
 */
const toStderr = (...args: unknown[]) => console.error(...args);

console.log = toStderr;
console.info = toStderr;
console.debug = toStderr;
