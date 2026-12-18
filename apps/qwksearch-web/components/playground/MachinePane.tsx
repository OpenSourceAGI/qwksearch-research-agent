"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import {
  buildMachineDocument,
  formatMachineSource,
  type PlaygroundSearchForm,
} from "@/lib/playground/search-request";
import { cn } from "@/lib/utils";

function highlightLine(line: string, index: number): ReactNode {
  if (index === 0) {
    return <span className="text-[var(--play-code-muted)]">{line}</span>;
  }
  // Simple key highlighting for "key": value lines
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

export function MachinePane({
  form,
  showDefaults,
  onShowDefaultsChange,
}: {
  form: PlaygroundSearchForm;
  showDefaults: boolean;
  onShowDefaultsChange: (v: boolean) => void;
}) {
  const [copied, setCopied] = useState(false);
  const source = useMemo(() => {
    const doc = buildMachineDocument(form, { showDefaults });
    return formatMachineSource(doc);
  }, [form, showDefaults]);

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

        <pre
          aria-label="API request"
          className="h-full overflow-auto p-4 font-mono text-[12.5px] leading-[22px] text-[var(--play-code-text)]"
        >
          <code>
            {lines.map((line, i) => (
              <div key={i} className="flex gap-4">
                <span
                  className="w-6 shrink-0 select-none text-right text-[var(--play-code-gutter)]"
                  aria-hidden
                >
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 whitespace-pre-wrap break-all">
                  {highlightLine(line, i)}
                </span>
              </div>
            ))}
          </code>
        </pre>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-[var(--play-code-line)] pt-3">
        <label className="flex cursor-pointer items-center gap-2 text-[13px] text-muted-foreground">
          <input
            type="checkbox"
            checked={showDefaults}
            onChange={(e) => onShowDefaultsChange(e.target.checked)}
            className="size-3.5 rounded border-[var(--play-control)] accent-primary"
          />
          Show defaults
        </label>
        <span className="pointer-coarse:hidden text-[12px] text-muted-foreground">
          ⌘↵ to run
        </span>
      </div>
    </div>
  );
}
