"use client";

import Link from "next/link";
import { ExternalLink, Loader2 } from "lucide-react";

export type SearchResultItem = {
  title?: string;
  url?: string;
  content?: string;
  snippet?: string;
  domain?: string;
};

export function HumanResults({
  results,
  loading,
  error,
  elapsedMs,
  emptyHint,
}: {
  results: SearchResultItem[];
  loading: boolean;
  error: string | null;
  elapsedMs: number | null;
  emptyHint?: string;
}) {
  if (loading) {
    return (
      <div className="flex min-h-[22rem] flex-1 flex-col items-center justify-center gap-3 text-muted-foreground lg:min-h-[min(39.5rem,calc(100dvh-11rem))]">
        <Loader2 className="size-5 animate-spin" />
        <p className="text-sm">Searching…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-[22rem] flex-1 flex-col items-start justify-center gap-3 rounded-[10px] border border-destructive/30 bg-destructive/5 p-6 lg:min-h-[min(39.5rem,calc(100dvh-11rem))]">
        <p className="text-sm font-medium text-destructive">Search failed</p>
        <p className="text-sm text-muted-foreground">{error}</p>
        <p className="text-[13px] text-muted-foreground">
          If this persists, add your Octen or search key in{" "}
          <Link href="/settings/search" className="underline underline-offset-2">
            Settings → Search
          </Link>
          .
        </p>
      </div>
    );
  }

  if (!results.length) {
    return (
      <div className="flex min-h-[22rem] flex-1 flex-col items-center justify-center gap-2 text-center text-muted-foreground lg:min-h-[min(39.5rem,calc(100dvh-11rem))]">
        <p className="text-sm">
          {emptyHint ?? "Run a search to see human-readable results here."}
        </p>
        <p className="max-w-sm text-[13px]">
          Switch to Machine to inspect the live request body as you edit the form.
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <p className="text-[13px] text-muted-foreground">
          {results.length} result{results.length === 1 ? "" : "s"}
          {elapsedMs != null ? ` · ${elapsedMs} ms` : null}
        </p>
      </div>
      <ul className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
        {results.map((r, i) => {
          const snippet = r.snippet || r.content || "";
          const host =
            r.domain ||
            (r.url
              ? (() => {
                  try {
                    return new URL(r.url).hostname;
                  } catch {
                    return "";
                  }
                })()
              : "");
          return (
            <li
              key={`${r.url ?? "r"}-${i}`}
              className="group border-b border-[var(--play-hairline)] pb-4 last:border-0"
            >
              <div className="mb-1 flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  {host ? (
                    <p className="mb-0.5 truncate text-[12px] text-muted-foreground">
                      {host}
                    </p>
                  ) : null}
                  {r.url ? (
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[15px] font-medium leading-snug text-foreground transition-colors hover:text-primary"
                    >
                      {r.title || r.url}
                    </a>
                  ) : (
                    <p className="text-[15px] font-medium">{r.title || "Untitled"}</p>
                  )}
                </div>
                {r.url ? (
                  <a
                    href={r.url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Open result"
                    className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-[6px] text-muted-foreground opacity-0 transition-opacity hover:bg-muted group-hover:opacity-100"
                  >
                    <ExternalLink className="size-3.5" />
                  </a>
                ) : null}
              </div>
              {snippet ? (
                <p className="line-clamp-3 text-[13px] leading-relaxed text-muted-foreground">
                  {snippet}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
