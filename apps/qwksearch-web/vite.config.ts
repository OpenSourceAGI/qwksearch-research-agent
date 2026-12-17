import vinext from "vinext";
import { createLogger, defineConfig } from "vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import rsc from "@vitejs/plugin-rsc";
import { helpDocsMdxPlugin } from "qwksearch-help-docs/vite";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
import { stripGoogleFontsImports } from "./lib/fonts/google-fonts";
import { lobeAliases, lobeDedupe } from "./lib/lobe-engine/lobe/aliases";

const logger = createLogger();
const _warn = logger.warn.bind(logger);
logger.warn = (msg, opts) => {
  if (msg.includes("pp-ed-ul.otf")) return;
  _warn(msg, opts);
};

// `cloudflare:workers` is only provided by @cloudflare/vite-plugin in the
// server (rsc/ssr) environments. A few shared modules that read env vars are
// also reachable from the client bundle, so stub the module there.
const cloudflareWorkersStub = fileURLToPath(
  new URL("./lib/cloudflare/workers-stub.ts", import.meta.url),
);

// What `research-agent-ui/workspace` resolves to in the ssr environment.
const workspaceServerStub = fileURLToPath(
  new URL("./lib/workspace/server-stub.ts", import.meta.url),
);
const workspaceEntrySource = resolve(__dirname, "../../packages/ui/research-agent-ui/src/workspace.ts");

export default defineConfig(({ command }) => ({
  customLogger: logger,
  resolve: {
    alias: {
      "shadcn-app-dock": resolve(__dirname, "../../packages/ui/shadcn-app-dock/src/index.ts"),
      "extract-webpage": resolve(__dirname, "../../packages/extract/extract-webpage/src"),
      "chat-agent-toolkit": resolve(__dirname, "../../packages/agents/chat-agent-toolkit/src"),
      "extract-pdf": resolve(__dirname, "../../packages/extract/extract-pdf/src/pdf-to-html.ts"),
      "extract-youtube": resolve(__dirname, "../../packages/extract/extract-youtube/src"),
      "qwksearch-api-client/openapi.json": resolve(__dirname, "../../packages/platform/qwksearch-api-client/qwksearch-openapi.json"),
      "qwksearch-api-client": resolve(__dirname, "../../packages/platform/qwksearch-api-client/src"),
      "write-language": resolve(__dirname, "../../packages/agents/write-language/src"),
      "search-web-api": resolve(__dirname, "../../packages/search/search-web-api/src"),
      ...lobeAliases,
    },
    // Source files imported from apps/qwk-in-lobe have no node_modules of
    // their own here (that app is a separate pnpm workspace), so their bare
    // imports must resolve from this app's dependencies.
    dedupe: lobeDedupe,
  },
  build: {

    minify: false,
    sourcemap: true,
    rollupOptions: {
      // `fsevents` is an optional macOS-only native module that rollup/chokidar
      // require() lazily inside a try/catch; it has no place in the Worker
      // bundle and is never installed on Linux, so leave it external.
      // `@mastra/core` and `@mastra/mcp` are optional dependencies with incorrect package.json exports.
      // `@llamaindex/liteparse` (dynamically imported by extract-pdf's
      // "liteparse" ParseMethod, behind a try/catch) ships a native napi addon
      // that workerd cannot load; nothing in this app opts into that method,
      // so keep it external rather than trying to bundle the .node binary.
      // `@napi-rs/canvas` (dynamically imported by extract-pdf's Docling OCR
      // page rasterizer, behind a try/catch fallback) is likewise a native
      // napi addon workerd cannot load.
      external: ["fsevents", /^@mastra\//, "@llamaindex/liteparse", "@napi-rs/canvas"],
    },
    rolldownOptions: {
      // Rolldown (Vite 8.x bundler) needs its own external list.
      //
      // Do NOT add `ai` / `@ai-sdk/*` here: this list applies to the server
      // (rsc/ssr) environments too, and an externalized bare import in a
      // Worker chunk fails at runtime with
      //   No such module "_next/static/ai" imported from "_next/static/route-*.js"
      // because workerd resolves bare specifiers relative to the chunk. The
      // AI SDK packages never reach the final client bundle anyway (they are
      // tree-shaken out), so they must simply be bundled server-side.
      //
      // Do NOT add `kokoro-js` here: this list applies to the client build too,
      // and externalizing it leaves a bare `import "kokoro-js"` the browser
      // can't resolve ("Failed to resolve module specifier"), crashing the
      // lazy-loaded voice component. It is a browser-only library and must be
      // bundled client-side; the `externalize-kokoro-on-server` plugin below
      // keeps it external in the server (rsc/ssr) worker build instead.
      //
      // `@llamaindex/liteparse` and `@napi-rs/canvas` are likewise kept
      // external — see the comments in `rollupOptions.external` above.
      external: ["fsevents", /^@mastra\//, "@llamaindex/liteparse", "@napi-rs/canvas"],
    },
  },
  environments: {
    // Cloudflare rejects a Worker upload whose source maps total more than
    // 15MB gzipped ("total sourcemap size is too large", API error 10021).
    // The unminified rsc/ssr bundles blow past that on their own (~68MB raw /
    // ~15.4MB gzipped), so `wrangler deploy` fails after the whole build has
    // run. Since `minify` is off, the deployed Worker chunks are already
    // readable source and the maps buy very little there, so don't emit them
    // for the two Worker environments. The client build keeps its maps: those
    // ship as static assets and don't count toward the Worker limit.
    rsc: { build: { sourcemap: false } },
    ssr: { build: { sourcemap: false } },
    // `minify: false` above is for the Worker, whose stack traces are read
    // straight from the deployed chunks. It was also shipping the browser
    // bundle unminified: the homepage downloaded ~15MB of JavaScript (3.5MB
    // gzipped), whitespace, comments and long local names included, and
    // parsed all of it before the workspace became interactive. Browsers get
    // the minified build; the client source maps above still resolve it.
    client: { build: { minify: true } },
  },
  ssr: {
    // Bundle workspace packages into the standalone output instead of treating
    // them as external dependencies (which vinext can't resolve at deploy time)
    noExternal: [
      "chat-agent-toolkit",
      "extract-webpage",
      "extract-pdf",
      "extract-youtube",
      "paper-metrics",
      "qwksearch-api-client",
      "write-language",
      "shadcn-app-dock",
      "search-web-api",
      "research-agent-ui",
      // `/api/news/trending` imports `trending-news-api/server`.
      "trending-news-api",
      // `/api/learn` imports `education-playlists/server`.
      "education-playlists",
    ],
  },
  plugins: [
    {
      // A remote `@import` inside a stylesheet blocks the first paint until
      // fonts.googleapis.com has answered. `shadcn-theme-menu/themes.css` opens
      // with one, and it is not ours to edit, so drop it (and any other Google
      // Fonts import) from the CSS here; `app/layout.tsx` loads the same
      // stylesheets without blocking. See lib/fonts/google-fonts.ts.
      name: "defer-google-fonts-imports",
      enforce: "pre",
      transform(code, id) {
        if (!/\.css(?:$|\?)/.test(id) || !code.includes("fonts.googleapis.com")) return null;
        const stripped = stripGoogleFontsImports(code);
        return stripped === code ? null : { code: stripped, map: null };
      },
    },
    // Compiles the `/docs` help content (packages/platform/qwksearch-help-docs) to modules at
    // build time. Without it the docs would have to compile MDX per request,
    // which needs `new Function` — workerd refuses, 500ing every docs page.
    helpDocsMdxPlugin(),
    {
      // `kokoro-js` (transformers.js / onnxruntime-web) is a browser-only TTS
      // library. It must be BUNDLED into the client so the lazy-loaded voice
      // component can resolve it at runtime — leaving it external emits a bare
      // `import "kokoro-js"` the browser can't resolve ("Failed to resolve
      // module specifier"), which crashes the component during RSC preload.
      //
      // In the server (rsc/ssr) worker build, however, onnxruntime's native
      // bindings have no place, and `kokoro-js` is never actually executed
      // there (kokoro.ts is `use client` and only imports the model at runtime
      // in the browser, via a dynamic `import()`). So keep it external for the
      // server environments only, instead of globally via rolldownOptions.
      name: "externalize-kokoro-on-server",
      enforce: "pre",
      resolveId(id) {
        const envName = this.environment?.name;
        if (
          (id === "kokoro-js" || id.startsWith("kokoro-js/")) &&
          (envName === "rsc" || envName === "ssr")
        ) {
          return { id, external: true };
        }
        return null;
      },
    },
    {
      // `research-agent-ui/workspace` is only ever imported in the browser (see
      // components/layout/WorkspaceMount), but the SSR build can't tell, and
      // bundled the entry's whole graph — the REASON editor and everything it
      // pulls in — into the Worker, where its size alone pushed the isolate
      // over 128 MB. Give the ssr environment a stub instead; see
      // lib/workspace/server-stub.ts.
      name: "client-only-workspace-on-server",
      enforce: "pre",
      // A `load` hook keyed on the resolved file, not `resolveId` on the bare
      // specifier: tsconfig `paths` resolve `research-agent-ui/*` straight to
      // the package's src before a resolveId hook here would see it.
      load(id) {
        if (this.environment?.name !== "ssr") return null;
        if (id.split("?")[0] !== workspaceEntrySource) return null;
        return readFileSync(workspaceServerStub, "utf8");
      },
    },
    {
      // Resolve `cloudflare:workers` to a harmless stub in the client build,
      // and in local `vite serve` (where we intentionally skip the
      // Cloudflare runner to avoid runtime bootstrap crashes).
      name: "stub-cloudflare-workers-client",
      enforce: "pre",
      resolveId(id) {
        if (
          id === "cloudflare:workers" &&
          (command === "serve" || this.environment?.name === "client")
        ) {
          return cloudflareWorkersStub;
        }
        return null;
      },
    },
    {
      // Provide a working CommonJS `require` in the Worker (rsc/ssr) bundle.
      //
      // `@vitejs/plugin-rsc` injects, in a non-rolldown production build, a
      // top-level `const x = require("node:async_hooks")` to install the
      // global `AsyncLocalStorage` (see its `globalAsyncLocalStoragePlugin`).
      // That assumes a Node target. In an ESM Cloudflare Worker `require` is
      // not a global, so deploy validation crashes with
      // "ReferenceError: require is not defined" before the Worker can run —
      // this is the single top-level `require()` in the whole worker bundle.
      //
      // A previous attempt assigned `globalThis.require =
      // createRequire(import.meta.url)` eagerly, but `createRequire` throws in
      // the workerd runtime; the throw was swallowed by its `catch`, leaving
      // `globalThis.require` undefined and the deploy still broken.
      //
      // Instead, install a `require` function that:
      //   * returns the statically-imported `node:async_hooks` namespace,
      //     which is guaranteed to resolve under the `nodejs_compat` flag and
      //     covers the one top-level require above; and
      //   * lazily falls back to `createRequire` for anything else, deferred
      //     inside the call so a throwing `createRequire` can never break
      //     module initialization. The remaining bundled `require()` calls
      //     target optional npm packages inside try/catch lazy-load guards, so
      //     they keep throwing a *catchable* error and degrade gracefully.
      //
      // Prepended to every server chunk (guarded + idempotent) so the global
      // is set before any module body runs. The client bundle is never
      // touched — `node:async_hooks`/`node:module` have no place in the
      // browser.
      name: "vinext-worker-require-shim",
      apply: "build",
      enforce: "post",
      renderChunk(code, _chunk, outputOptions) {
        const envName = this.environment?.name;
        const dir = outputOptions.dir || "";
        const isServer =
          envName === "rsc" ||
          envName === "ssr" ||
          (!envName && /[\\/]server(?:[\\/]|$)/.test(dir));
        if (!isServer) return null;
        if (outputOptions.format && outputOptions.format !== "es") return null;
        if (!/\brequire\s*\(/.test(code)) return null;

        const shim =
          'import * as __vinextAsyncHooks from "node:async_hooks";\n' +
          'import { createRequire as __vinextCreateRequire } from "node:module";\n' +
          'if (typeof globalThis.require === "undefined") {\n' +
          "  let __vinextCjsRequire;\n" +
          "  globalThis.require = function (id) {\n" +
          '    if (id === "node:async_hooks" || id === "async_hooks") return __vinextAsyncHooks;\n' +
          "    if (__vinextCjsRequire === undefined) {\n" +
          "      try { __vinextCjsRequire = __vinextCreateRequire(import.meta.url); }\n" +
          "      catch { __vinextCjsRequire = null; }\n" +
          "    }\n" +
          "    if (__vinextCjsRequire) return __vinextCjsRequire(id);\n" +
          '    throw new Error("Dynamic require of \\"" + id + "\\" is not supported");\n' +
          "  };\n" +
          "}\n";
        return { code: shim + code, map: null };
      },
    },
    vinext(),
    ...(command === "serve"
      ? []
      : [
          cloudflare({
            viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
            configPath: "./wrangler.jsonc",
          }),
        ]),
    {
      // Different plugins (vinext, @vitejs/plugin-rsc, and our own config)
      // disagree per-environment about whether react/react-dom should be
      // pre-bundled (`optimizeDeps.include`) or left external
      // (`optimizeDeps.exclude`). Vite's config merge concatenates array
      // configs from every plugin rather than letting one override another,
      // so a package can end up in both lists for the same environment —
      // esbuild then crashes with "The entry point ... cannot be marked as
      // external" because a package can't be a scan entry point and
      // external in the same build.
      //
      // `configEnvironment` runs after all plugins' `config` hooks have
      // merged into the environment, and hands us the live (mutable)
      // resolved config object, so removing the overlap here — instead of
      // returning a config to merge — actually sticks.
      name: "fix-optimize-deps-include-exclude-conflict",
      enforce: "post",
      configEnvironment(_name, config) {
        const include = new Set(config.optimizeDeps?.include ?? []);
        const exclude = config.optimizeDeps?.exclude;
        if (!exclude) return;
        config.optimizeDeps.exclude = exclude.filter((id) => !include.has(id));
      },
    },
  ],
}));
