export const DEMO_URL = 'https://notebooklm-api-demo.vtempest.workers.dev';
export const ADMIN_URL = `${DEMO_URL}/admin`;
export const NPM_URL = 'https://www.npmjs.com/package/notebooklm-api-client';
export const GITHUB_URL = 'https://github.com/OpenSourceAGI/qwksearch-research-agent';
export const PACKAGE_GITHUB_URL = `${GITHUB_URL}/tree/master/packages/render/notebooklm-api-client`;
export const HELP_DOCS_URL = 'https://qwksearch.com/docs/notebooklm';

export const docsConfig = {
  title: 'notebooklm-api-client',
  description:
    'NotebookLM API on Cloudflare Workers + Containers — login, list, create, ask, summarize.',
  github: GITHUB_URL,
  githubDocs: `${GITHUB_URL}/tree/master/packages/render/notebooklm-api-client/site/content/docs`,
  favicon: '/icon.svg',
  topLinks: [
    { text: 'Docs', url: '/docs' },
    { text: 'Admin login', url: '/docs/admin-login' },
    { text: 'Live admin', url: ADMIN_URL, external: true },
    { text: 'npm', url: NPM_URL, external: true },
    { text: 'GitHub', url: GITHUB_URL, external: true },
  ],
};

export type DocsConfig = typeof docsConfig;
