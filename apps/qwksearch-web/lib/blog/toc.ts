/**
 * Heading outline for regular blog posts.
 *
 * The vinext build compiles MDX with `rehypeToc`, but `next dev` uses
 * `@mdx-js/loader`, which does not emit a `toc` export or heading ids.
 * The post page builds the outline from the raw body and the MDX heading
 * components assign the same ids, so Copy Link anchors work in both.
 */

export interface BlogHeading {
  title: string;
  url: string;
  depth: number;
}

/** github-slugger compatible ids for the plain headings in these posts. */
export function createHeadingSlugger() {
  const seen = new Map<string, number>();

  return function slug(value: string): string {
    const base =
      value
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, '')
        .replace(/\s+/g, '-') || 'section';
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}-${count}`;
  };
}

function headingText(raw: string): string {
  return raw
    .replace(/\[([^\]]+)]\([^)]*\)/g, '$1')
    .replace(/[`*_~]/g, '')
    .trim();
}

/** `##` and `###` headings, in document order. */
export function tocFromMarkdown(markdown: string): BlogHeading[] {
  const slug = createHeadingSlugger();
  const headings: BlogHeading[] = [];
  let inFence = false;

  for (const line of markdown.split(/\r?\n/)) {
    if (/^```/.test(line.trim())) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const match = /^(#{2,3})\s+(.+?)\s*$/.exec(line);
    if (!match) continue;

    const title = headingText(match[2]);
    if (!title) continue;
    headings.push({
      title,
      url: `#${slug(title)}`,
      depth: match[1].length,
    });
  }

  return headings;
}
