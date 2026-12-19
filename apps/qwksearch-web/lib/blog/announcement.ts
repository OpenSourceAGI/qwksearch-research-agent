/**
 * Copy and timing helpers for the regular `/blog/[slug]` announcement layout.
 * Paper-tagged posts keep the research layout and do not use these.
 */
import type { BlogAuthor, BlogTag } from './index';

const announcementDate = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

/** Small mono label above the title, from the first tag. */
export function categoryLabel(tags: Pick<BlogTag, 'name'>[]): string {
  const name = tags[0]?.name?.trim();
  return name ? name.toLowerCase() : 'blog';
}

/** `MAR 1, 2026` */
export function formatAnnouncementDate(date: Date | string): string {
  const value = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(value.getTime())) return '';
  return announcementDate.format(value).toUpperCase();
}

/** `Alex Rivera` or `Alex Rivera and Morgan Lee` */
export function formatAuthorNames(authors: Pick<BlogAuthor, 'name'>[]): string {
  const names = authors.map((author) => author.name.trim()).filter(Boolean);
  if (names.length === 0) return 'QwkSearch';
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

/**
 * Whole minutes at 200 words per minute, at least 1.
 * Frontmatter is already stripped from `markdown`.
 */
export function estimateReadMinutes(markdown: string): number {
  const text = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/!\[[^\]]*]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)]\([^)]*\)/g, '$1')
    .replace(/[#>*_~-]/g, ' ');
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

export function formatReadTime(minutes: number): string {
  const value = Math.max(1, Math.round(minutes));
  return `${value} MIN READ`;
}
