"use client";

import { useMemo, useState } from "react";
import type { PaperExtras, PaperFigurePoint } from "@/lib/blog/paper-extras";
import { formatBenchmarkMarkdownTable } from "@/lib/blog/paper-extras";

export function BenchmarkChart({
  benchmark,
}: {
  benchmark: PaperExtras["benchmark"];
}) {
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const { maxCost, maxAcc } = useMemo(() => {
    const costs = benchmark.points.map((p) => p.cost);
    const accs = benchmark.points.map((p) => p.accuracy);
    return {
      maxCost: Math.max(...costs, 1) * 1.08,
      maxAcc: Math.max(...accs, 1) * 1.12,
    };
  }, [benchmark.points]);

  const mdTable = useMemo(
    () => formatBenchmarkMarkdownTable(benchmark),
    [benchmark],
  );

  async function copyTable() {
    try {
      await navigator.clipboard.writeText(mdTable);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* ignore */
    }
  }

  const hovered = benchmark.points.find((p) => p.id === hoverId) ?? null;

  return (
    <div className="mt-2">
      <h2 className="font-[family-name:var(--paper-display)] text-2xl font-semibold tracking-tight text-foreground sm:text-[1.65rem]">
        <span className="hidden font-mono text-[0.7em] text-[var(--paper-tertiary)] machine:inline">
          ##{" "}
        </span>
        {benchmark.title}
      </h2>

      {/* Human: desktop scatter */}
      <div className="mt-6 hidden sm:block machine:hidden">
        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg border border-[var(--paper-stroke)] bg-[var(--paper-muted)]">
          <svg
            viewBox="0 0 640 400"
            className="h-full w-full"
            role="img"
            aria-label={`${benchmark.yLabel} versus ${benchmark.xLabel}`}
          >
            <defs>
              <pattern
                id="paper-grid"
                width="40"
                height="40"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 40 0 L 0 0 0 40"
                  fill="none"
                  stroke="var(--paper-stroke)"
                  strokeWidth="0.75"
                />
              </pattern>
            </defs>
            <rect x="56" y="24" width="540" height="320" fill="url(#paper-grid)" />
            <line
              x1="56"
              y1="344"
              x2="596"
              y2="344"
              stroke="var(--paper-stroke-strong)"
              strokeWidth="1"
            />
            <line
              x1="56"
              y1="24"
              x2="56"
              y2="344"
              stroke="var(--paper-stroke-strong)"
              strokeWidth="1"
            />
            <text
              x="326"
              y="384"
              textAnchor="middle"
              className="fill-[var(--paper-tertiary)]"
              style={{ fontSize: 11, fontFamily: "ui-monospace, monospace" }}
            >
              {benchmark.xLabel}
            </text>
            <text
              x="18"
              y="184"
              textAnchor="middle"
              transform="rotate(-90 18 184)"
              className="fill-[var(--paper-tertiary)]"
              style={{ fontSize: 11, fontFamily: "ui-monospace, monospace" }}
            >
              {benchmark.yLabel}
            </text>
            {benchmark.points.map((point) => {
              const cx = 56 + (point.cost / maxCost) * 540;
              const cy = 344 - (point.accuracy / maxAcc) * 320;
              const isQwk = point.series === "qwk";
              const active = hoverId === point.id;
              const labelRight = cx > 480;
              return (
                <g
                  key={point.id}
                  onMouseEnter={() => setHoverId(point.id)}
                  onMouseLeave={() => setHoverId(null)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={cx}
                    cy={cy}
                    r={active ? 8 : 6}
                    fill={isQwk ? "var(--paper-accent)" : "transparent"}
                    stroke={isQwk ? "var(--paper-accent)" : "var(--paper-stroke-strong)"}
                    strokeWidth={isQwk ? 0 : 1.5}
                    opacity={hoverId && !active ? 0.35 : 1}
                  />
                  {isQwk || active ? (
                    <text
                      x={labelRight ? cx - 10 : cx + 10}
                      y={cy + 4}
                      textAnchor={labelRight ? "end" : "start"}
                      className="fill-[var(--paper-tertiary)]"
                      style={{ fontSize: 10, fontFamily: "ui-monospace, monospace" }}
                      opacity={hoverId && !active ? 0.25 : 1}
                    >
                      {point.label}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </svg>
          {hovered ? (
            <div className="pointer-events-none absolute right-3 top-3 rounded-md border border-[var(--paper-stroke)] bg-background/95 px-3 py-2 text-xs shadow-sm">
              <p className="font-medium text-foreground">{hovered.label}</p>
              <p className="mt-0.5 font-mono text-[10px] text-[var(--paper-tertiary)]">
                {hovered.accuracy}% · {hovered.cost} CPM
              </p>
            </div>
          ) : (
            <div className="pointer-events-none absolute bottom-3 left-3 flex gap-3 font-mono text-[10px] uppercase tracking-wider text-[var(--paper-tertiary)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-full bg-[var(--paper-accent)]" />
                Qwk
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-full border border-[var(--paper-stroke-strong)]" />
                Others
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Human: mobile bars */}
      <div className="mt-6 space-y-2.5 sm:hidden machine:hidden">
        {[...benchmark.points]
          .sort((a, b) => b.accuracy - a.accuracy)
          .map((point) => (
            <BarRow key={point.id} point={point} maxAcc={maxAcc} />
          ))}
      </div>

      {benchmark.footnote ? (
        <p className="mt-3 font-mono text-[11px] leading-relaxed text-[var(--paper-tertiary)] machine:hidden">
          {benchmark.footnote}
        </p>
      ) : null}

      {/* Machine: markdown table + copy */}
      <div className="mt-6 hidden machine:block">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="font-mono text-xs text-[var(--paper-tertiary)]">
            ### {benchmark.title}
          </p>
          <button
            type="button"
            onClick={() => void copyTable()}
            className="rounded border border-[var(--paper-stroke)] px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground hover:text-foreground"
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <pre className="overflow-x-auto rounded-lg border border-[var(--paper-stroke)] bg-[var(--paper-muted)] p-4 font-mono text-[12px] leading-relaxed text-foreground">
          {mdTable}
        </pre>
        {benchmark.footnote ? (
          <p className="mt-2 font-mono text-[11px] text-[var(--paper-tertiary)]">
            {benchmark.footnote}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function BarRow({
  point,
  maxAcc,
}: {
  point: PaperFigurePoint;
  maxAcc: number;
}) {
  const width = `${Math.max(6, (point.accuracy / maxAcc) * 100)}%`;
  const isQwk = point.series === "qwk";
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-foreground">{point.label}</span>
        <span className="font-mono text-[10px] text-[var(--paper-tertiary)]">
          {point.accuracy}% / {point.cost}CPM
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-sm bg-secondary">
        <div
          className="h-full rounded-sm"
          style={{
            width,
            background: isQwk ? "var(--paper-accent)" : "var(--paper-stroke-strong)",
            opacity: isQwk ? 1 : 0.55,
          }}
        />
      </div>
    </div>
  );
}
