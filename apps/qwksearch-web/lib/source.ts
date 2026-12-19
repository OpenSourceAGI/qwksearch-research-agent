/// <reference path="./import-meta-glob.d.ts" />
/**
 * Fumadocs loader for the public `/blog` collection.
 *
 * The Fumadocs blog guide registers `content/blog` with `defineCollections`
 * from `fumadocs-mdx/macro`. This app ships to a Cloudflare Worker through
 * vinext: there is no filesystem to scan at request time, and `fumadocs-mdx`
 * is not wired into the host. Content is inlined with `import.meta.glob`
 * instead — the same constraint that keeps `/docs` on the glob pipeline
 * rather than `fumadocs-mdx` codegen.
 *
 * Each file is globbed twice:
 *   * `?raw` for frontmatter and the raw Markdown body;
 *   * compiled, so the page body is a React component and the Worker never
 *     runs `new Function` (`EvalError: Code generation from strings
 *     disallowed for this context`).
 *
 * The compile is `helpDocsMdxPlugin()` from `qwksearch-help-docs/vite`,
 * already registered in `vite.config.ts` and `vitest.config.ts`.
 */
import { frontmatter as parseFrontmatter } from 'fumadocs-core/content/md/frontmatter';
import { loader } from 'fumadocs-core/source';
import type { TableOfContents } from 'fumadocs-core/toc';
import type { FC } from 'react';

import { type BlogAuthor, blogPageSchema } from './blog';

const GLOB_PREFIX = '../content/blog/';
const CONTENT_ROOT = 'apps/qwksearch-web/content/blog';

const rawFiles = import.meta.glob('../content/blog/**/*.{md,mdx}', {
  query: '?raw',
  import: 'default',
  eager: true,
});

type BlogBody = FC<{ components?: Record<string, unknown> }>;

interface CompiledPost {
  default: BlogBody;
  toc?: TableOfContents;
}

const compiledFiles = import.meta.glob<CompiledPost>('../content/blog/**/*.{md,mdx}', {
  eager: true,
});

export interface BlogPageData {
  title: string;
  description?: string;
  date?: string | Date;
  tags?: string[];
  authors?: string[];
  image?: string;
  /** Raw MDX body with frontmatter stripped. */
  content: string;
  body: BlogBody;
  toc: TableOfContents;
  load: () => Promise<{ body: BlogBody; toc: TableOfContents }>;
}

type BlogFile = {
  type: 'page';
  path: string;
  absolutePath: string;
  data: BlogPageData;
};

function asStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.filter((item): item is string => typeof item === 'string');
}

function collectFiles(): BlogFile[] {
  const files: BlogFile[] = [];

  for (const key of Object.keys(rawFiles).sort()) {
    if (!key.startsWith(GLOB_PREFIX)) continue;

    const relativePath = key.slice(GLOB_PREFIX.length);
    const name = relativePath.slice(relativePath.lastIndexOf('/') + 1);
    if (!/\.mdx?$/.test(name)) continue;

    const compiled = compiledFiles[key];
    if (!compiled) {
      throw new Error(
        `No compiled module for blog post "${relativePath}". Register ` +
          `helpDocsMdxPlugin() from "qwksearch-help-docs/vite" in the Vite and Vitest configs.`,
      );
    }

    const raw = rawFiles[key];
    const { data: frontmatter, content } = parseFrontmatter(raw);
    const parsed = blogPageSchema.safeParse(frontmatter);
    const fm = (parsed.success ? parsed.data : frontmatter) as Record<string, unknown>;
    const title =
      typeof fm.title === 'string' && fm.title.trim()
        ? fm.title
        : name.replace(/\.mdx?$/, '');

    const body = compiled.default;
    const toc = compiled.toc ?? [];

    files.push({
      type: 'page',
      path: relativePath,
      absolutePath: `${CONTENT_ROOT}/${relativePath}`,
      data: {
        title,
        description: typeof fm.description === 'string' ? fm.description : undefined,
        date: fm.date as string | Date | undefined,
        tags: asStringArray(fm.tags),
        authors: asStringArray(fm.authors),
        image: typeof fm.image === 'string' ? fm.image : undefined,
        content,
        body,
        toc,
        load: async () => ({ body, toc }),
      },
    });
  }

  return files;
}

export const blogSource = loader(
  { files: collectFiles() },
  {
    baseUrl: '/blog',
  },
);

/** Public authors for QwkSearch posts. Keys match `authors` in frontmatter. */
export const blogAuthors: Record<string, BlogAuthor> = {
  alex: {
    name: 'Alex Rivera',
    title: 'Research lead',
    url: 'https://github.com/OpenSourceAGI',
    image: 'https://avatars.githubusercontent.com/u/228143132',
  },
  morgan: {
    name: 'Morgan Lee',
    title: 'Search engineer',
    url: 'https://github.com/OpenSourceAGI',
    image: 'https://avatars.githubusercontent.com/u/228143132',
  },
  sam: {
    name: 'Sam Okonkwo',
    title: 'Agent platform',
    url: 'https://github.com/OpenSourceAGI',
    image: 'https://avatars.githubusercontent.com/u/228143132',
  },
  qwksearch: {
    name: 'QwkSearch',
    title: 'Product',
    url: 'https://qwksearch.com',
    image: 'https://avatars.githubusercontent.com/u/228143132',
  },
};

export type BlogSourcePage = ReturnType<typeof blogSource.getPages>[number];
