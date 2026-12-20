import Link from 'next/link';
import { cn } from '@/lib/cn';
import type { BlogHeading } from '@/lib/blog/toc';

function HeadingList({ items }: { items: BlogHeading[] }) {
  return (
    <ol className="flex flex-col gap-2">
      {items.map((item) => (
        <li key={item.url} style={{ paddingInlineStart: Math.max(0, item.depth - 2) * 12 }}>
          <Link
            href={item.url}
            className="text-sm text-fd-muted-foreground transition-colors hover:text-fd-foreground"
          >
            {item.title}
          </Link>
        </li>
      ))}
    </ol>
  );
}

/** Heading table of contents: sticky on desktop, disclosure on smaller screens. */
export function BlogHeadingToc({
  items,
  className,
}: {
  items: BlogHeading[];
  className?: string;
}) {
  if (items.length === 0) return null;

  return (
    <div className={className}>
      <details className="rounded-lg border border-fd-border bg-fd-card px-3 py-2 lg:hidden">
        <summary className="cursor-pointer font-mono text-xs uppercase tracking-wide text-fd-muted-foreground">
          Contents
        </summary>
        <div className="mt-3">
          <HeadingList items={items} />
        </div>
      </details>
      <nav
        aria-label="Contents"
        className={cn('sticky top-24 hidden lg:block')}
      >
        <p className="mb-3 font-mono text-xs uppercase tracking-wide text-fd-muted-foreground">
          Contents
        </p>
        <HeadingList items={items} />
      </nav>
    </div>
  );
}
