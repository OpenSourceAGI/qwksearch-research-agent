"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type SegmentOption<T extends string> = {
  id: T;
  label: string;
  disabled?: boolean;
};

export function SegmentControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className,
  size = "md",
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  className?: string;
  size?: "sm" | "md";
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState({ left: 0, width: 0 });

  useLayoutEffect(() => {
    const root = listRef.current;
    if (!root) return;
    const active = root.querySelector<HTMLElement>(`[data-segment-id="${value}"]`);
    if (!active) return;
    setPill({ left: active.offsetLeft, width: active.offsetWidth });
  }, [value, options]);

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "relative inline-flex items-center rounded-[8px] bg-[var(--play-segment)] p-[3px]",
        className,
      )}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute top-[3px] bottom-[3px] rounded-[6px] bg-[var(--play-pill)] shadow-sm transition-[transform,width] duration-300"
        style={{
          width: pill.width,
          transform: `translateX(${pill.left}px)`,
          transitionTimingFunction: "var(--play-ease)",
        }}
      />
      {options.map((opt) => {
        const selected = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            data-segment-id={opt.id}
            aria-selected={selected}
            disabled={opt.disabled}
            onClick={() => !opt.disabled && onChange(opt.id)}
            className={cn(
              "relative z-10 rounded-[6px] px-3 font-medium text-[13px] transition-colors",
              size === "sm" ? "py-[5px]" : "py-1.5",
              selected
                ? "text-[var(--play-ink)]"
                : "text-muted-foreground hover:text-foreground",
              opt.disabled && "cursor-not-allowed opacity-40",
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function ViewToggle({
  value,
  onChange,
}: {
  value: "human" | "machine";
  onChange: (v: "human" | "machine") => void;
}) {
  return (
    <SegmentControl
      ariaLabel="View"
      value={value}
      onChange={onChange}
      size="sm"
      options={[
        { id: "human", label: "Human" },
        { id: "machine", label: "Machine" },
      ]}
    />
  );
}
