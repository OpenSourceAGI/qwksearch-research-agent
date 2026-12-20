import type { Metadata } from 'next';
import { getTags } from '@/lib/blog';
import { listPublicPosts } from '@/lib/blog/public';
import { BlogHeader, BlogTagCards, BlogTitle } from '@/components/blog';
import { config } from '@/lib/config/site';

export const metadata: Metadata = {
  title: `Blog tags - ${config.appName}`,
  description: `Browse ${config.appName} blog posts by tag.`,
};

export default async function Page() {
  const tags = getTags(await listPublicPosts());

  return (
    <div className="mx-auto flex w-full max-w-(--fd-layout-width) flex-col gap-4 px-4 py-12">
      <BlogHeader>
        <BlogTitle>All Tags</BlogTitle>
      </BlogHeader>
      <BlogTagCards tags={tags} />
    </div>
  );
}
