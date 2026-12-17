"use client";

import Link from "next/link";
import { PlayShell } from "@/components/playground/PlayShell";

export default function PlayExtractPage() {
  return (
    <PlayShell title="Extract" docsHref="/docs">
      <div className="qwk-play flex flex-1 flex-col items-start justify-center gap-4 p-8 lg:p-12">
        <p className="text-sm font-medium text-muted-foreground">Coming soon</p>
        <h1 className="max-w-lg text-2xl font-semibold tracking-tight">
          Extract playground
        </h1>
        <p className="max-w-md text-[15px] leading-relaxed text-muted-foreground">
          URL → cited article extraction will land here next. For now, run web
          search in the playground or use the chat agent extract tools.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/play/search"
            className="inline-flex h-9 items-center rounded-[6px] bg-primary px-4 text-sm font-medium text-primary-foreground"
          >
            Open Search playground
          </Link>
          <Link
            href="/settings/search"
            className="inline-flex h-9 items-center rounded-[6px] border border-border px-4 text-sm text-muted-foreground hover:text-foreground"
          >
            Search settings
          </Link>
        </div>
      </div>
    </PlayShell>
  );
}
