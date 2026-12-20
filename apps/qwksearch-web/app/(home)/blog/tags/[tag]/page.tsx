import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTagPosts, getTags } from '@/lib/blog';
import { listPublicPosts } from '@/lib/blog/public';
import { BlogCards, BlogHeader, BlogTitle } from '@/components/blog';
import { config } from '@/lib/config/site';

type Props = { params: Promise<{ tag: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { tag } = await params;
  const result = getTagPosts(await listPublicPosts(), tag);
  return {
    title: result ? `${result.tag.name} - ${config.appName} Blog` : `Tag - ${config.appName}`,
  };
}

export default async function Page({ params }: Props) {
  const { tag } = await params;
  const result = getTagPosts(await listPublicPosts(), tag);
  if (!result) notFound();

  return (
    <div className="mx-auto flex w-full max-w-(--fd-layout-width) flex-col gap-4 px-4 py-12">
      <BlogHeader>
        <BlogTitle>{result.tag.name}</BlogTitle>
      </BlogHeader>
      <BlogCards posts={result.posts} />
    </div>
  );
}

export async function generateStaticParams() {
  const tags = getTags(await listPublicPosts());
  return tags.map((tag) => ({ tag: tag.slug }));
}
