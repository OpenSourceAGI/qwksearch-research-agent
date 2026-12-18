import { defineConfig } from 'vitest/config';

/**
 * Root Vitest project registry.
 *
 * Replaces the old `vitest.workspace.ts`: Vitest 4 dropped support for the
 * workspace file, so that config was silently ignored and a root `vitest run`
 * fell back to globbing every test file with no per-package settings.
 *
 * Each entry points at a package's own `vitest.config.*`, which owns its
 * environment, include globs and coverage scope. Packages that use a
 * different runner are intentionally absent and run from their own scripts:
 * `domain-rank` and `extract-pdf` (bun test), `extract-youtube` (jest) and
 * `language-model-training` (pytest).
 */

/**
 * Vitest 5's HTML reporter ignores `outputFile` and writes `<outputDir>/index.html`
 * plus its UI bundle, where `outputDir` is a *reporter option* defaulting to
 * `.vitest`. A reporter named on the command line (`--reporter=html`) is
 * constructed without options and would silently keep that default, writing the
 * report somewhere nobody looks -- so the reporter and its destination both have
 * to be declared here.
 *
 * The report stays opt-in so a plain `vitest run` does not pay for copying the UI
 * bundle; `test:report` writes it to `coverage/html`, which is gitignored.
 */
const htmlReportDir = process.env.VITEST_HTML_REPORT_DIR;

export default defineConfig({
  test: {
    reporters: htmlReportDir
      ? ['default', ['html', { outputDir: htmlReportDir }]]
      : ['default'],
    projects: [
      'apps/qwk-vscode-ext',
      'apps/qwksearch-desktop',
      'apps/qwksearch-browser-ext',
      'apps/qwksearch-web',
      'packages/extract/ace-bench',
      'packages/widgets/ads-in-chat-answers',
      'packages/agents/chat-agent-toolkit',
      'packages/widgets/education-playlists',
      'packages/extract/extract-cite',
      'packages/extract/extract-name',
      'packages/extract/extract-webpage',
      'packages/render/html-renderer-api',
      'packages/platform/legal-terms-privacy-policy',
      'packages/render/notebooklm-api-client',
      'packages/extract/paper-metrics',
      'packages/platform/qwksearch-api-client',
      'packages/platform/qwksearch-mcp-server',
      'packages/widgets/react-weather-forecast',
      'packages/ui/reason-editor',
      'packages/extract/extract-refdoc',
      'packages/render/render-url-to-html/scraper-jsdom',
      'packages/render/render-url-to-html/scraper-puppeteer',
      'packages/ui/research-agent-ui',
      'packages/search/search-autocomplete',
      'packages/search/search-web-api',
      'packages/ui/shadcn-app-dock',
      'packages/ui/shadcn-settings',
      'packages/platform/subscribe-with-crypto',
      'packages/widgets/trending-news-api',
      'packages/ui/use-voice-control',
      'packages/platform/qwksearch-help-docs',
      'packages/widgets/wallpaper-art',
      'packages/agents/write-language',
      '.github/scripts',
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      reportsDirectory: './coverage',
      // Reported per package by each project's own `include`; anything not
      // claimed by a project is build output or config and stays out.
      exclude: [
        '**/node_modules/**',
        '**/dist/**',
        '**/build/**',
        '**/.next/**',
        '**/.output/**',
        '**/.wxt/**',
        '**/.svelte-kit/**',
        '**/coverage/**',
        '**/test/**',
        '**/tests/**',
        '**/__tests__/**',
        '**/*.config.*',
        '**/*.d.ts',
      ],
    },
  },
});
