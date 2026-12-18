"use client";

import { useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

function highlightLine(line: string, index: number): ReactNode {
  if (index === 0) {
    return <span className="text-[var(--play-code-muted)]">{line}</span>;
  }
  const keyMatch = line.match(/^(\s*)("(?:\\.|[^"\\])*")(\s*:)(.*)$/);
  if (keyMatch) {
    return (
      <>
        <span>{keyMatch[1]}</span>
        <span className="text-[var(--play-code-key)]">{keyMatch[2]}</span>
        <span className="text-[var(--play-code-muted)]">{keyMatch[3]}</span>
        <span>{keyMatch[4]}</span>
      </>
    );
  }
  return line;
}

/** Shared Machine JSON pane for Search / Extract playgrounds. */
export function MachineJsonPane({
  source,
  showDefaults,
  onShowDefaultsChange,
}: {
  source: string;
  showDefaults: boolean;
  onShowDefaultsChange: (v: boolean) => void;
}) {
  const [copied, setCopied] = useState(false);
  const lines = source.split("\n");

  async function copy() {
    try {
      await navigator.clipboard.writeText(source);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="rounded-[6px] border border-[var(--play-control)] bg-[var(--play-surface)] px-2 py-1 text-[12px] font-medium text-muted-foreground">
          JSON
        </span>
        <label className="flex cursor-pointer items-center gap-2 text-[12px] text-muted-foreground">
          <input
            type="checkbox"
            checked={showDefaults}
            onChange={(e) => onShowDefaultsChange(e.target.checked)}
            className="size-3.5 rounded border-border"
          />
          Show defaults
        </label>
      </div>

      <div
        className={cn(
          "relative min-h-[22rem] flex-1 overflow-hidden rounded-[10px] bg-[var(--play-code)] shadow-[0_0_0_1px_var(--play-code-outline)]",
          "lg:min-h-[min(39.5rem,calc(100dvh-11rem))]",
        )}
      >
        <button
          type="button"
          aria-label="Copy code"
          onClick={copy}
          className="absolute right-2 top-2 z-10 inline-flex size-8 items-center justify-center rounded-[6px] text-[var(--play-code-muted)] transition-colors hover:bg-white/5 hover:text-[var(--play-code-text)]"
        >
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
        </button>

        <pre className="h-full overflow-auto p-4 pr-12 font-mono text-[12.5px] leading-5 text-[var(--play-code-text)]">
          <code>
            {lines.map((line, i) => (
              <div key={i} className="whitespace-pre-wrap break-all">
                {highlightLine(line, i)}
              </div>
            ))}
          </code>
        </pre>
      </div>
    </div>
  );
}
