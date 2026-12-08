/**
 * Reads H1–H3 headings out of article markdown so the panel can show an
 * outline that jumps to each heading in the rendered markdown. Same idea as
 * research-agent-ui's `extractOutline`, without pulling Fumadocs into LobeHub.
 */

export interface ArticleOutlineItem {
  /** 1 for H1, 2 for H2, 3 for H3. */
  depth: number;
  /** Stable key for React lists (not a DOM id — the markdown renderer assigns those). */
  key: string;
  title: string;
}

const slugify = (text: string): string =>
  text
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-+|-+$/g, '')
    .slice(0, 48) || 'section';

/**
 * Outline from markdown ATX headings (`#` … `###`). Fenced code blocks are
 * skipped so a `#` inside a code sample never becomes a TOC entry.
 */
export const extractMarkdownOutline = (markdown: string): ArticleOutlineItem[] => {
  if (!markdown.trim()) return [];

  const items: ArticleOutlineItem[] = [];
  let inFence = false;

  for (const line of markdown.split('\n')) {
    if (/^```/.test(line.trim())) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const match = /^(#{1,3})\s+(.+?)\s*$/.exec(line);
    if (!match) continue;

    const title = match[2].replaceAll(/\s+/g, ' ').trim();
    if (!title) continue;

    items.push({
      depth: match[1].length,
      key: `outline-${items.length + 1}-${slugify(title)}`,
      title,
    });
  }

  return items;
};

/** Scroll the first rendered heading whose text matches `title` into view. */
export const scrollToOutlineTitle = (title: string, root: HTMLElement | null | undefined) => {
  if (!root) return;
  const reduceMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  for (const heading of root.querySelectorAll<HTMLElement>('h1, h2, h3')) {
    const text = (heading.textContent ?? '').replaceAll(/\s+/g, ' ').trim();
    if (text !== title) continue;
    heading.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
    return;
  }
};
