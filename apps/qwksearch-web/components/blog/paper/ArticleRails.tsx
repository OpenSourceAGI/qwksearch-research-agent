import type { ReactNode } from "react";

/**
 * 12-column paper grid with vertical rail lines on section edges
 * (Parallel-style chrome, Qwk tokens).
 */
export function ArticleRails({
  children,
  className = "",
  as: Tag = "section",
  "data-rail": dataRail = true,
}: {
  children: ReactNode;
  className?: string;
  as?: "section" | "div" | "header" | "footer" | "aside";
  "data-rail"?: boolean;
}) {
  return (
    <Tag
      data-rail={dataRail ? "" : undefined}
      className={`paper-rails relative grid grid-cols-12 gap-x-4 px-[var(--paper-space-24)] md:gap-x-6 ${className}`}
    >
      {dataRail ? (
        <>
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-[var(--paper-space-24)] w-px bg-[var(--paper-stroke)]"
          />
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-[var(--paper-space-24)] w-px bg-[var(--paper-stroke)]"
          />
        </>
      ) : null}
      {children}
    </Tag>
  );
}

/** Centered article column (~6–8 cols). */
export function ArticleColumn({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`col-span-12 md:col-span-8 md:col-start-3 lg:col-span-6 lg:col-start-4 ${className}`}
    >
      {children}
    </div>
  );
}
