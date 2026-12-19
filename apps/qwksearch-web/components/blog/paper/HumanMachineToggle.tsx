"use client";

import { useEffect, useState } from "react";

export type PaperReadMode = "human" | "machine";

const STORAGE_KEY = "qwk-paper-read-mode";

export function usePaperReadMode(): [PaperReadMode, (mode: PaperReadMode) => void] {
  const [mode, setMode] = useState<PaperReadMode>("human");

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === "human" || stored === "machine") setMode(stored);
    } catch {
      /* ignore */
    }
  }, []);

  function update(next: PaperReadMode) {
    setMode(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
  }

  return [mode, update];
}

/** Floating bottom Human | Machine toggle for paper posts. */
export function HumanMachineToggle({
  mode,
  onChange,
}: {
  mode: PaperReadMode;
  onChange: (mode: PaperReadMode) => void;
}) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4">
      <div
        role="group"
        aria-label="Reading mode"
        className="pointer-events-auto inline-flex items-center gap-0.5 rounded-full border border-[var(--paper-stroke)] bg-[var(--paper-surface)]/95 p-1 shadow-lg backdrop-blur-md"
      >
        <ModeButton active={mode === "human"} onClick={() => onChange("human")}>
          Human
        </ModeButton>
        <ModeButton active={mode === "machine"} onClick={() => onChange("machine")}>
          Machine
        </ModeButton>
      </div>
    </div>
  );
}

function ModeButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-full px-4 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors ${
        active
          ? "bg-foreground text-background"
          : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}
