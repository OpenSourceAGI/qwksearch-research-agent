import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { BlogCards } from '@/components/blog';
import { tagSlug } from '@/lib/blog';
import { listPublicPosts } from '@/lib/blog/public';
import { config } from '@/lib/config/site';

export const metadata: Metadata = {
  title: `Blog - ${config.appName}`,
  description: `Product updates, research notes, and how we build ${config.appName}.`,
  alternates: { canonical: '/blog' },
};

type Props = { searchParams: Promise<{ tag?: string; q?: string }> };

export default async function Page({ searchParams }: Props) {
  const params = await searchParams;
  const tag = params.tag?.trim();
  if (tag) redirect(`/blog/tags/${tagSlug(tag)}`);

  const q = params.q?.trim().toLowerCase() ?? '';
  let posts = await listPublicPosts();
  if (q) {
    posts = posts.filter(
      (post) =>
        post.title.toLowerCase().includes(q) ||
        (post.description ?? '').toLowerCase().includes(q),
    );
  }

  return (
    <div className="mx-auto w-full max-w-(--fd-layout-width) px-4 py-12">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Blog</h1>
          <p className="mt-2 text-fd-muted-foreground">
            Product updates, research notes, and how we build {config.appName}.
          </p>
        </div>
        <Link
          href="/blog/tags"
          className="text-sm text-fd-muted-foreground transition-colors hover:text-fd-accent-foreground"
        >
          All tags
        </Link>
      </div>
      {posts.length === 0 ? (
        <p className="text-fd-muted-foreground">No posts yet.</p>
      ) : (
        <BlogCards posts={posts} />
      )}
    </div>
  );
}
