import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';

/** Navbar options for the Fumadocs Home Layout around `/blog`. */
export function baseOptions(): BaseLayoutProps {
  return {
    nav: {
      title: (
        <span className="inline-flex items-center gap-2">
          <img src="/favicon.ico" alt="" className="size-5 rounded" />
          QwkSearch
        </span>
      ),
      url: '/',
    },
    links: [
      { text: 'Docs', url: '/docs' },
      { text: 'Blog', url: '/blog' },
      { text: 'Playground', url: '/play/search' },
    ],
    githubUrl: 'https://github.com/OpenSourceAGI/qwksearch-research-agent',
  };
}
