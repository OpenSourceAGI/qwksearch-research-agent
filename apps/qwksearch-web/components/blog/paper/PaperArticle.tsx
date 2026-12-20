"use client";

import Link from "next/link";
import type { BlogPostRow } from "@/lib/blog/posts";
import type { PaperExtras } from "@/lib/blog/paper-extras";
import { config } from "@/lib/config/site";
import { ArticleColumn, ArticleRails } from "./ArticleRails";
import { BenchmarkChart } from "./BenchmarkChart";
import { DarkCodeBlock } from "./DarkCodeBlock";
import { HumanMachineToggle, usePaperReadMode } from "./HumanMachineToggle";
import { MethodologyAside } from "./MethodologyAside";
import { PaperHero } from "./PaperHero";
import { PaperMarkdown } from "./PaperMarkdown";
import { RelatedPapersGrid } from "./RelatedPapersGrid";

/**
 * QwkSearch paper-release layout: rails grid, Human/Machine modes,
 * methodology aside, benchmark figure, dark code, related grid.
 * The Fumadocs Home Layout already supplies the site navbar, so this
 * article does not draw a second header.
 */
export function PaperArticle({
  post,
  related,
  extras,
}: {
  post: BlogPostRow;
  related: BlogPostRow[];
  extras: PaperExtras | null;
}) {
  const [mode, setMode] = usePaperReadMode();

  return (
    <div
      className="paper-article min-h-screen bg-[var(--paper-bg)] text-foreground"
      data-mode={mode}
    >
      <article>
        <ArticleRails>
          <ArticleColumn>
            <PaperHero post={post} notice={extras?.notice} />
          </ArticleColumn>
        </ArticleRails>

        {post.coverImageUrl ? (
          <ArticleRails className="pb-4">
            <div className="col-span-12 md:col-span-10 md:col-start-2">
              <div className="overflow-hidden border border-[var(--paper-stroke)] bg-secondary machine:hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={post.coverImageUrl}
                  alt=""
                  className="aspect-[21/9] w-full object-cover"
                />
              </div>
              <p className="hidden font-mono text-xs text-[var(--paper-tertiary)] machine:block">
                [cover]({post.coverImageUrl})
              </p>
            </div>
          </ArticleRails>
        ) : null}

        <ArticleRails className="pb-4">
          <ArticleColumn>
            {extras?.sampleQuestion ? (
              <blockquote className="mb-8 rounded-lg border border-[var(--paper-stroke)] bg-[var(--paper-muted)] px-5 py-4 text-[0.95rem] leading-relaxed text-muted-foreground">
                <span className="mb-2 hidden font-mono text-xs text-[var(--paper-tertiary)] machine:block">
                  ### Notes
                </span>
                <span className="mb-2 block font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--paper-tertiary)] machine:hidden">
                  Sample question
                </span>
                <span className="block">“{extras.sampleQuestion}”</span>
              </blockquote>
            ) : null}
            <PaperMarkdown content={post.content || ""} />
          </ArticleColumn>
        </ArticleRails>

        {extras?.benchmark ? (
          <ArticleRails className="py-8">
            <div className="col-span-12 lg:col-span-7 lg:col-start-2">
              <BenchmarkChart benchmark={extras.benchmark} />
            </div>
            <div className="col-span-12 lg:col-span-3 lg:col-start-10">
              <MethodologyAside blocks={extras.methodology} />
            </div>
          </ArticleRails>
        ) : extras?.methodology?.length ? (
          <ArticleRails className="py-6">
            <ArticleColumn>
              <MethodologyAside blocks={extras.methodology} />
            </ArticleColumn>
          </ArticleRails>
        ) : null}

        {extras?.code ? (
          <ArticleRails className="pb-4">
            <ArticleColumn>
              <DarkCodeBlock snippet={extras.code} />
            </ArticleColumn>
          </ArticleRails>
        ) : null}

        {(post.authorBio || post.authorName) && (
          <ArticleRails className="py-8">
            <ArticleColumn>
              <div className="border border-[var(--paper-stroke)] bg-[var(--paper-muted)] p-5 sm:p-6">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--paper-tertiary)]">
                  About the author
                </p>
                <div className="mt-3 flex gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-secondary text-base font-semibold">
                    {(post.authorName || "Q").slice(0, 1).toUpperCase()}
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">{post.authorName}</p>
                    {post.authorRole ? (
                      <p className="text-sm text-muted-foreground">{post.authorRole}</p>
                    ) : null}
                    {post.authorBio ? (
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                        {post.authorBio}
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>
            </ArticleColumn>
          </ArticleRails>
        )}

        <ArticleRails className="pb-4">
          <ArticleColumn>
            <div className="overflow-hidden border border-[var(--paper-stroke)] bg-primary px-6 py-8 text-primary-foreground sm:px-8">
              <h2 className="font-[family-name:var(--paper-display)] text-xl font-semibold tracking-tight sm:text-2xl">
                <span className="hidden font-mono text-sm opacity-70 machine:inline">
                  ##{" "}
                </span>
                Build with cited research
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-primary-foreground/80">
                Search 100+ engines, extract sources, and draft in REASON — all in one{" "}
                {config.appName} workspace.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  href="/"
                  className="rounded-lg bg-primary-foreground px-4 py-2 text-sm font-medium text-primary hover:opacity-90"
                >
                  Try {config.appName}
                </Link>
                <Link
                  href="/features"
                  className="rounded-lg border border-primary-foreground/30 px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-foreground/10"
                >
                  See features
                </Link>
              </div>
            </div>
          </ArticleColumn>
        </ArticleRails>

        <RelatedPapersGrid posts={related} />
      </article>

      <HumanMachineToggle mode={mode} onChange={setMode} />
    </div>
  );
}
