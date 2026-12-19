import type { PaperMethodologyBlock } from "@/lib/blog/paper-extras";

export function MethodologyAside({
  blocks,
}: {
  blocks: PaperMethodologyBlock[];
}) {
  if (!blocks.length) return null;

  return (
    <>
      {/* Desktop / tablet column (human) */}
      <aside className="hidden lg:block machine:hidden">
        <div className="sticky top-24 space-y-6 border-l border-[var(--paper-stroke)] py-1 pl-5 pr-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--paper-tertiary)]">
            Methodology
          </p>
          {blocks.map((block) => (
            <div key={block.title}>
              <h3 className="text-sm font-semibold tracking-tight text-foreground">
                {block.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                {block.body}
              </p>
            </div>
          ))}
        </div>
      </aside>

      {/* Mobile collapsible (human) */}
      <details className="group mt-6 rounded-lg border border-[var(--paper-stroke)] bg-[var(--paper-muted)] lg:hidden machine:hidden">
        <summary className="cursor-pointer list-none px-4 py-3 font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--paper-tertiary)] marker:content-none [&::-webkit-details-marker]:hidden">
          <span className="flex items-center justify-between gap-2">
            Methodology
            <span className="text-foreground transition-transform group-open:rotate-45">+</span>
          </span>
        </summary>
        <div className="space-y-4 border-t border-[var(--paper-stroke)] px-4 py-4">
          {blocks.map((block) => (
            <div key={block.title}>
              <h3 className="text-sm font-semibold text-foreground">{block.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{block.body}</p>
            </div>
          ))}
        </div>
      </details>

      {/* Machine mode: markdown headings */}
      <div className="mt-8 hidden space-y-4 font-mono text-sm machine:block">
        <p className="text-[var(--paper-tertiary)]">### Methodology</p>
        {blocks.map((block) => (
          <div key={block.title}>
            <p className="text-foreground">#### {block.title}</p>
            <p className="mt-1 text-muted-foreground">{block.body}</p>
          </div>
        ))}
      </div>
    </>
  );
}
