"use client";

import { useMemo, useState } from "react";
import type { PaperCodeSnippet } from "@/lib/blog/paper-extras";

export function DarkCodeBlock({ snippet }: { snippet: PaperCodeSnippet }) {
  const [copied, setCopied] = useState(false);
  const lines = useMemo(() => snippet.code.replace(/\n$/, "").split("\n"), [snippet.code]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(snippet.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="mt-10">
      {/* Human: dark framed block */}
      <div className="overflow-hidden rounded-xl border border-zinc-700 bg-zinc-950 text-zinc-100 shadow-sm machine:hidden">
        <div className="flex items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-900/80 px-4 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-zinc-100">{snippet.title}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="rounded border border-zinc-700 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              {snippet.language}
            </span>
            <button
              type="button"
              onClick={() => void copy()}
              className="rounded border border-zinc-700 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-zinc-300 hover:bg-zinc-800 hover:text-white"
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
        <pre className="overflow-x-auto p-4 font-mono text-[12.5px] leading-6">
          <code>
            {lines.map((line, i) => (
              <span key={i} className="block">
                <span className="mr-4 inline-block w-6 select-none text-right text-zinc-600">
                  {i + 1}
                </span>
                <span className="text-zinc-200">{line || " "}</span>
              </span>
            ))}
          </code>
        </pre>
      </div>

      {/* Machine: fenced block */}
      <div className="hidden machine:block">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="font-mono text-xs text-[var(--paper-tertiary)]">
            ### {snippet.title}
          </p>
          <button
            type="button"
            onClick={() => void copy()}
            className="rounded border border-[var(--paper-stroke)] px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground hover:text-foreground"
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <pre className="overflow-x-auto rounded-lg border border-[var(--paper-stroke)] bg-[var(--paper-muted)] p-4 font-mono text-[12px] leading-relaxed text-foreground">
          {`\`\`\`${snippet.language}\n${snippet.code}\n\`\`\``}
        </pre>
      </div>
    </div>
  );
}
