import { Image } from 'fumadocs-core/framework';
import type { ReactNode } from 'react';
import type { BlogPost } from '@/lib/blog';
import type { BlogHeading } from '@/lib/blog/toc';
import {
  categoryLabel,
  formatAnnouncementDate,
  formatAuthorNames,
  formatReadTime,
} from '@/lib/blog/announcement';
import { BlogCopyLink } from './copy-link';
import { BlogHeadingToc } from './heading-toc';
import { BlogPostNav, BlogTags } from './index';

/**
 * Regular post page: category, date, title, authors, read time, copy link,
 * heading contents, and the article body. Paper posts use `PaperArticle`.
 */
export function BlogAnnouncement({
  post,
  toc,
  readMinutes,
  newer,
  older,
  children,
}: {
  post: BlogPost;
  toc: BlogHeading[];
  readMinutes: number;
  newer?: BlogPost;
  older?: BlogPost;
  children: ReactNode;
}) {
  const date = post.date ? formatAnnouncementDate(post.date) : '';

  return (
    <article className="w-full">
      <header className="border-b border-fd-border">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10 lg:flex-row lg:items-stretch lg:py-14">
          <div className="flex min-w-0 flex-1 flex-col justify-between gap-8">
            <div className="flex flex-col gap-4">
              <p className="font-mono text-xs font-medium uppercase tracking-wide text-fd-muted-foreground">
                // {categoryLabel(post.tags)}
              </p>
              <h1 className="text-3xl font-normal leading-tight tracking-tight text-pretty md:text-4xl xl:text-5xl">
                {post.title}
              </h1>
              {post.tags.length > 0 ? <BlogTags tags={post.tags} /> : null}
            </div>
            {date ? (
              <time
                dateTime={post.date instanceof Date ? post.date.toISOString() : String(post.date)}
                className="font-mono text-xs font-medium uppercase tracking-wide text-fd-muted-foreground"
              >
                {date}
              </time>
            ) : null}
          </div>
          {post.image ? (
            <div className="relative aspect-[2/1] w-full overflow-hidden bg-fd-muted lg:mt-0 lg:w-[min(100%,28rem)] lg:shrink-0">
              <Image
                src={post.image}
                alt=""
                width={1200}
                height={600}
                className="absolute inset-0 size-full object-cover"
              />
            </div>
          ) : null}
        </div>
        <div className="border-t border-fd-border">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-mono text-sm">{formatAuthorNames(post.authors)}</p>
            <div className="flex flex-wrap items-center gap-4">
              <p className="font-mono text-xs font-medium uppercase tracking-wide text-fd-muted-foreground">
                {formatReadTime(readMinutes)}
              </p>
              <BlogCopyLink path={post.url} />
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-12 lg:py-14">
        <BlogHeadingToc items={toc} />
        <div className="min-w-0">
          <div className="prose min-w-0 max-w-none">{children}</div>
          <BlogPostNav newer={newer} older={older} className="mt-12" />
        </div>
      </div>
    </article>
  );
}
