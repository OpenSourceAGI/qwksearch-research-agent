"use client";

import { useCallback, useMemo, useState } from "react";
import { CornerDownLeft, ExternalLink, Loader2, TextSelect } from "lucide-react";
import Link from "next/link";
import {
  DEFAULT_EXTRACT_FORM,
  EXTRACT_GHOST_URL,
  EXTRACT_MODES,
  EXTRACT_TRY_TEMPLATES,
  buildExtractMachineDocument,
  buildExtractRequestBody,
  formatExtractMachineSource,
  isValidExtractUrl,
  type ExtractMode,
  type PlaygroundExtractForm,
} from "@/lib/playground/extract-request";
import { cn } from "@/lib/utils";
import { SegmentControl, ViewToggle } from "./SegmentControl";
import { MachineJsonPane } from "./MachineJsonPane";

type ExtractArticle = {
  title?: string;
  url?: string;
  html?: string;
  cite?: string;
  author?: string;
  date?: string;
  source?: string;
  word_count?: number;
};

export function ExtractPlayground() {
  const [form, setForm] = useState<PlaygroundExtractForm>(DEFAULT_EXTRACT_FORM);
  const [view, setView] = useState<"human" | "machine">("machine");
  const [showDefaults, setShowDefaults] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [article, setArticle] = useState<ExtractArticle | null>(null);
  const [cached, setCached] = useState<boolean | null>(null);
  const [elapsedMs, setElapsedMs] = useState<number | null>(null);
  const [ran, setRan] = useState(false);

  const patch = useCallback((partial: Partial<PlaygroundExtractForm>) => {
    setForm((prev) => ({ ...prev, ...partial }));
  }, []);

  const machineSource = useMemo(() => {
    const doc = buildExtractMachineDocument(form, { showDefaults });
    return formatExtractMachineSource(doc);
  }, [form, showDefaults]);

  const acceptSuggestion = useCallback(() => {
    if (!form.url.trim()) {
      patch({ url: EXTRACT_GHOST_URL });
    }
  }, [form.url, patch]);

  const runExtract = useCallback(async () => {
    let body = buildExtractRequestBody(form);
    if (!body.url.trim()) {
      acceptSuggestion();
      body = buildExtractRequestBody({ ...form, url: EXTRACT_GHOST_URL });
    }
    if (!isValidExtractUrl(body.url)) {
      setError("Enter a valid http(s) URL");
      setView("human");
      setRan(true);
      return;
    }

    setLoading(true);
    setError(null);
    setView("human");
    setRan(true);
    const started = performance.now();

    try {
      const res = await fetch("/api/play/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      setElapsedMs(Math.round(performance.now() - started));
      if (!res.ok) {
        setArticle(null);
        setCached(null);
        setError(
          typeof data.error === "string"
            ? data.error
            : typeof data.message === "string"
              ? data.message
              : `Extract failed (${res.status})`,
        );
        return;
      }
      setArticle((data.article as ExtractArticle) ?? null);
      setCached(typeof data.cached === "boolean" ? data.cached : null);
    } catch (e) {
      setArticle(null);
      setCached(null);
      setElapsedMs(null);
      setError(e instanceof Error ? e.message : "Extract failed");
    } finally {
      setLoading(false);
    }
  }, [acceptSuggestion, form]);

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <section className="flex w-full flex-col gap-5 p-5 lg:w-2/5 lg:min-w-80 lg:max-w-xl lg:overflow-y-auto lg:p-8">
        <div>
          <p className="text-[13px] font-medium text-muted-foreground">Define</p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight">Extract</h1>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Turn a public URL into clean, citable article HTML via Tractor.
          </p>
        </div>

        <div className="space-y-2">
          <label className="text-[13px] font-medium" htmlFor="extract-url">
            URL
          </label>
          <input
            id="extract-url"
            type="url"
            value={form.url}
            placeholder={EXTRACT_GHOST_URL}
            onChange={(e) => patch({ url: e.target.value })}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                void runExtract();
              }
            }}
            className="h-10 w-full rounded-[8px] border border-[var(--play-control)] bg-[var(--play-surface)] px-3 text-[14px] outline-none ring-offset-background placeholder:text-muted-foreground/50 focus-visible:ring-2 focus-visible:ring-ring"
          />
          <div className="flex flex-wrap gap-1.5 pt-1">
            {EXTRACT_TRY_TEMPLATES.map((t) => (
              <button
                key={t.label}
                type="button"
                onClick={() => patch({ url: t.url })}
                className="rounded-[6px] border border-dashed border-[var(--play-subtle)]/50 px-2 py-0.5 text-[12px] text-muted-foreground hover:bg-[var(--play-chip)]/60"
              >
                Try: {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-[13px] font-medium" htmlFor="extract-objective">
            Objective{" "}
            <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <textarea
            id="extract-objective"
            value={form.objective}
            rows={2}
            placeholder="What should the agent focus on in this page?"
            onChange={(e) => patch({ objective: e.target.value })}
            className="w-full resize-y rounded-[8px] border border-[var(--play-control)] bg-[var(--play-surface)] px-3 py-2 text-[14px] outline-none ring-offset-background placeholder:text-muted-foreground/50 focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        <div className="space-y-2">
          <p className="text-[13px] font-medium">Mode</p>
          <SegmentControl
            ariaLabel="Extract mode"
            options={EXTRACT_MODES.map((m) => ({ id: m.id, label: m.label }))}
            value={form.mode}
            onChange={(id) => patch({ mode: id as ExtractMode })}
          />
          <p className="text-[12px] text-muted-foreground">
            {EXTRACT_MODES.find((m) => m.id === form.mode)?.description}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void runExtract()}
          disabled={loading}
          className={cn(
            "inline-flex h-10 items-center justify-center gap-2 rounded-[8px] bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity",
            loading && "opacity-70",
          )}
        >
          {loading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <TextSelect className="size-4" />
          )}
          Run Extract
          <span className="ml-1 hidden items-center gap-0.5 text-[11px] opacity-70 pointer-coarse:hidden sm:inline-flex">
            <CornerDownLeft className="size-3" />
          </span>
        </button>
      </section>

      <section className="flex min-h-0 flex-1 flex-col border-t border-[var(--play-hairline)] p-5 lg:border-l lg:border-t-0 lg:p-8">
        <div className="mb-4 flex items-center justify-between gap-3">
          <ViewToggle value={view} onChange={setView} />
          {ran && elapsedMs != null && view === "human" ? (
            <span className="text-[12px] text-muted-foreground">{elapsedMs} ms</span>
          ) : null}
        </div>

        {view === "machine" ? (
          <MachineJsonPane
            source={machineSource}
            showDefaults={showDefaults}
            onShowDefaultsChange={setShowDefaults}
          />
        ) : loading ? (
          <div className="flex min-h-[22rem] flex-1 flex-col items-center justify-center gap-3 text-muted-foreground lg:min-h-[min(39.5rem,calc(100dvh-11rem))]">
            <Loader2 className="size-5 animate-spin" />
            <p className="text-sm">Extracting…</p>
          </div>
        ) : error ? (
          <div className="flex min-h-[22rem] flex-1 flex-col items-start justify-center gap-3 rounded-[10px] border border-destructive/30 bg-destructive/5 p-6">
            <p className="text-sm font-medium text-destructive">Extract failed</p>
            <p className="text-sm text-muted-foreground">{error}</p>
          </div>
        ) : !article ? (
          <div className="flex min-h-[22rem] flex-1 flex-col items-center justify-center gap-2 text-center text-muted-foreground">
            <p className="text-sm">Run Extract to see the article here.</p>
            <p className="max-w-sm text-[13px]">
              Switch to Machine to inspect the live request body as you edit the form.
            </p>
          </div>
        ) : (
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto">
            <div className="space-y-1">
              <div className="flex flex-wrap items-baseline gap-2">
                <h2 className="text-lg font-semibold tracking-tight">
                  {article.title || "Untitled"}
                </h2>
                {cached != null ? (
                  <span className="rounded-[4px] bg-[var(--play-chip)] px-1.5 py-0.5 text-[11px] text-muted-foreground">
                    {cached ? "cached" : "fresh"}
                  </span>
                ) : null}
              </div>
              {article.url ? (
                <Link
                  href={article.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground"
                >
                  {article.source || article.url}
                  <ExternalLink className="size-3" />
                </Link>
              ) : null}
              <p className="text-[12px] text-muted-foreground">
                {[article.author, article.date, article.word_count != null ? `${article.word_count} words` : null]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {article.cite ? (
                <p className="rounded-[8px] border border-[var(--play-hairline)] bg-[var(--play-surface)] px-3 py-2 text-[12px] text-muted-foreground">
                  {article.cite}
                </p>
              ) : null}
            </div>
            <div
              className="prose prose-sm dark:prose-invert max-w-none text-[14px] leading-relaxed"
              dangerouslySetInnerHTML={{
                __html: article.html || "<p>No content returned.</p>",
              }}
            />
          </div>
        )}
      </section>
    </div>
  );
}
