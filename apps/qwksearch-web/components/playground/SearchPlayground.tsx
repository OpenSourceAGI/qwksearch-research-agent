"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  ChevronDown,
  ChevronRight,
  CornerDownLeft,
  Search as SearchIcon,
} from "lucide-react";
import {
  DEFAULT_FORM,
  GHOST_SUGGESTION,
  SEARCH_MODES,
  SEARCH_SURFACES,
  TRY_TEMPLATES,
  buildSearchRequestBody,
  type PlaygroundSearchForm,
  type RecencyFilter,
  type SearchMode,
  type SearchSurface,
} from "@/lib/playground/search-request";
import { cn } from "@/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { SegmentControl, ViewToggle } from "./SegmentControl";
import { MachinePane } from "./MachinePane";
import { HumanResults, type SearchResultItem } from "./HumanResults";

const RECENCY_OPTIONS: { id: RecencyFilter; label: string }[] = [
  { id: "day", label: "Past day" },
  { id: "week", label: "Past week" },
  { id: "month", label: "Past month" },
  { id: "year", label: "Past year" },
];

function FilterChip({
  label,
  active,
  onClear,
  children,
}: {
  label: string;
  active?: boolean;
  onClear?: () => void;
  children: ReactNode;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex h-[26px] items-center gap-1 rounded-[6px] border px-2 text-[12px] transition-colors",
            active
              ? "border-solid border-[var(--play-control)] bg-[var(--play-chip)] text-foreground"
              : "border-dashed border-[var(--play-subtle)]/50 text-muted-foreground hover:bg-[var(--play-chip)]/60",
          )}
        >
          {active ? null : <span aria-hidden>+</span>}
          <span>{label}</span>
          {active && onClear ? (
            <span
              role="button"
              tabIndex={0}
              aria-label={`Clear ${label}`}
              className="ml-0.5 text-muted-foreground hover:text-foreground"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onClear();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  e.stopPropagation();
                  onClear();
                }
              }}
            >
              ×
            </span>
          ) : null}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 rounded-[10px] p-3">
        {children}
      </PopoverContent>
    </Popover>
  );
}

export function SearchPlayground() {
  const [form, setForm] = useState<PlaygroundSearchForm>(DEFAULT_FORM);
  const [view, setView] = useState<"human" | "machine">("machine");
  const [showDefaults, setShowDefaults] = useState(false);
  const [queriesOpen, setQueriesOpen] = useState(false);
  const [objectiveOpen, setObjectiveOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [elapsedMs, setElapsedMs] = useState<number | null>(null);
  const [ran, setRan] = useState(false);

  const patch = useCallback((partial: Partial<PlaygroundSearchForm>) => {
    setForm((prev) => ({ ...prev, ...partial }));
  }, []);

  const acceptSuggestion = useCallback(() => {
    if (!form.query.trim()) {
      patch({ query: GHOST_SUGGESTION });
    }
  }, [form.query, patch]);

  const runSearch = useCallback(async () => {
    const body = buildSearchRequestBody(form);
    if (!body.query.trim() && !body.search_queries.length && !body.objective.trim()) {
      acceptSuggestion();
      return;
    }

    setLoading(true);
    setError(null);
    setView("human");
    setRan(true);

    try {
      const res = await fetch("/api/play/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setResults([]);
        setElapsedMs(null);
        setError(
          typeof data.error === "string"
            ? data.error
            : typeof data.message === "string"
              ? data.message
              : `Request failed (${res.status})`,
        );
        return;
      }
      const list = Array.isArray(data.results) ? data.results : [];
      setResults(list);
      setElapsedMs(
        typeof data.elapsedTime === "number" ? data.elapsedTime : null,
      );
    } catch (e) {
      setResults([]);
      setElapsedMs(null);
      setError(e instanceof Error ? e.message : "Network error");
    } finally {
      setLoading(false);
    }
  }, [form, acceptSuggestion]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        void runSearch();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [runSearch]);

  const modeLabel = useMemo(
    () => SEARCH_MODES.find((m) => m.id === form.mode)?.label ?? "Fast",
    [form.mode],
  );

  const domainsLabel = form.domains.length
    ? form.domains.length === 1
      ? form.domains[0]
      : `${form.domains.length} domains`
    : "Domains";

  const recencyLabel =
    RECENCY_OPTIONS.find((r) => r.id === form.recency)?.label ?? "Published after";

  return (
    <div className="tab-enter flex min-h-0 flex-1 flex-col lg:flex-row">
      {/* Form column */}
      <section
        aria-label="Define a web search"
        className="flex w-full flex-col gap-6 overflow-y-auto p-5 lg:w-2/5 lg:min-w-80 lg:max-w-xl lg:p-6"
      >
        <h1 className="sr-only">Web search</h1>

        <SegmentControl
          ariaLabel="Search APIs"
          value={form.surface}
          onChange={(surface: SearchSurface) => patch({ surface })}
          options={SEARCH_SURFACES.map((s) => ({
            id: s.id,
            label: s.label,
          }))}
        />

        <form
          className="flex flex-col gap-6"
          onSubmit={(e) => {
            e.preventDefault();
            void runSearch();
          }}
        >
          {/* Query + ghost suggestion */}
          <div>
            <label htmlFor="web-search" className="sr-only">
              Describe your search
            </label>
            <div className="relative grid h-10 grid-cols-1 items-center rounded-[6px] border border-[var(--play-control)] bg-[var(--play-field)] px-3">
              <SearchIcon className="pointer-events-none absolute left-3 size-4 text-[var(--play-subtle)]" />
              {!form.query ? (
                <div
                  id="web-search-suggestion"
                  className="pointer-events-none col-start-1 row-start-1 flex items-center justify-between pl-7 pr-1 text-[13px] text-muted-foreground/55"
                >
                  <span className="truncate">
                    <span className="sr-only">
                      Press Tab to use the suggestion:{" "}
                    </span>
                    {GHOST_SUGGESTION}
                  </span>
                  <button
                    type="button"
                    aria-label="Use the suggestion"
                    className="pointer-events-auto shrink-0 rounded-[4px] border border-[var(--play-control)] bg-[var(--play-surface)] px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-muted-foreground"
                    onClick={acceptSuggestion}
                  >
                    <span className="pointer-coarse:hidden">TAB</span>
                    <span className="hidden pointer-coarse:inline">USE</span>
                  </button>
                </div>
              ) : null}
              <input
                id="web-search"
                type="text"
                maxLength={2000}
                enterKeyHint="search"
                autoComplete="off"
                value={form.query}
                onChange={(e) => patch({ query: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === "Tab" && !form.query.trim()) {
                    e.preventDefault();
                    acceptSuggestion();
                  }
                }}
                className="col-start-1 row-start-1 h-full w-full bg-transparent pl-7 text-[13px] outline-none placeholder:text-transparent"
              />
            </div>

            <div
              role="group"
              aria-label="Try a template"
              className="mt-3 flex flex-wrap items-center gap-1.5"
            >
              <span className="mr-1 text-[12px] text-muted-foreground">Try</span>
              {TRY_TEMPLATES.map((t) => (
                <button
                  key={t.label}
                  type="button"
                  onClick={() =>
                    patch({
                      query: t.query,
                      objective: "",
                      searchQueries: [],
                    })
                  }
                  className="h-7 rounded-full border border-[var(--play-control)] bg-[var(--play-surface)] px-2.5 text-xs text-foreground transition-colors hover:bg-[var(--play-chip)]/60 motion-safe:active:scale-[0.97]"
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Search queries */}
          <div>
            <button
              type="button"
              aria-expanded={queriesOpen}
              aria-controls="web-queries"
              onClick={() => setQueriesOpen((v) => !v)}
              className="group/header flex w-full cursor-pointer items-center justify-between text-left"
            >
              <span className="text-[13px] font-medium">Search queries</span>
              <ChevronDown
                className={cn(
                  "size-4 text-muted-foreground transition-transform",
                  queriesOpen && "rotate-180",
                )}
              />
            </button>
            {queriesOpen ? (
              <div id="web-queries" className="mt-2 space-y-2">
                <textarea
                  value={form.searchQueries.join("\n")}
                  onChange={(e) =>
                    patch({
                      searchQueries: e.target.value
                        .split("\n")
                        .map((l) => l.trimEnd()),
                    })
                  }
                  rows={3}
                  placeholder="One query per line (optional keyword variants)"
                  className="w-full rounded-[6px] border border-[var(--play-control)] bg-[var(--play-field)] px-3 py-2 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
            ) : null}
          </div>

          {/* Objective */}
          <div>
            <button
              type="button"
              aria-expanded={objectiveOpen}
              aria-controls="web-objective"
              onClick={() => setObjectiveOpen((v) => !v)}
              className="group/header flex w-full cursor-pointer items-center justify-between text-left"
            >
              <span className="text-[13px] font-medium">Objective</span>
              <ChevronDown
                className={cn(
                  "size-4 text-muted-foreground transition-transform",
                  objectiveOpen && "rotate-180",
                )}
              />
            </button>
            {objectiveOpen ? (
              <div id="web-objective" className="mt-2">
                <textarea
                  value={form.objective}
                  onChange={(e) => patch({ objective: e.target.value })}
                  rows={3}
                  placeholder="Optional instructions for how to interpret results"
                  className="w-full rounded-[6px] border border-[var(--play-control)] bg-[var(--play-field)] px-3 py-2 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
            ) : null}
          </div>

          {/* Filters */}
          <div className="flex flex-wrap gap-2">
            <FilterChip
              label={recencyLabel}
              active={Boolean(form.recency)}
              onClear={() => patch({ recency: null })}
            >
              <p className="mb-2 text-[13px] font-medium">Published after</p>
              <div className="flex flex-col gap-1">
                {RECENCY_OPTIONS.map((opt) => (
                  <button
                    key={opt.id!}
                    type="button"
                    onClick={() => patch({ recency: opt.id })}
                    className={cn(
                      "rounded-[6px] px-2 py-1.5 text-left text-[13px] hover:bg-muted",
                      form.recency === opt.id && "bg-muted font-medium",
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </FilterChip>

            <FilterChip
              label={domainsLabel}
              active={form.domains.length > 0}
              onClear={() => patch({ domains: [] })}
            >
              <p className="mb-2 text-[13px] font-medium">Domains</p>
              <p className="mb-2 text-[12px] text-muted-foreground">
                Comma-separated allow-list (appended as site: filters).
              </p>
              <input
                type="text"
                value={form.domains.join(", ")}
                onChange={(e) =>
                  patch({
                    domains: e.target.value
                      .split(",")
                      .map((d) => d.trim())
                      .filter(Boolean),
                  })
                }
                placeholder="arxiv.org, nature.com"
                className="w-full rounded-[6px] border border-[var(--play-control)] bg-[var(--play-field)] px-2.5 py-1.5 text-[13px] outline-none"
              />
            </FilterChip>
          </div>

          {/* Additional options */}
          <div>
            <button
              type="button"
              aria-expanded={optionsOpen}
              onClick={() => setOptionsOpen((v) => !v)}
              className="flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground"
            >
              <ChevronRight
                className={cn(
                  "size-3.5 transition-transform",
                  optionsOpen && "rotate-90",
                )}
              />
              Additional options
            </button>
            {optionsOpen ? (
              <div className="mt-3 space-y-3 rounded-[8px] border border-[var(--play-hairline)] p-3">
                <label className="flex items-center justify-between gap-3 text-[13px]">
                  <span>Safe search</span>
                  <input
                    type="checkbox"
                    checked={form.safesearch}
                    onChange={(e) => patch({ safesearch: e.target.checked })}
                    className="size-3.5 accent-primary"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[13px]">
                  <span className="text-muted-foreground">Language</span>
                  <input
                    type="text"
                    value={form.lang}
                    onChange={(e) => patch({ lang: e.target.value })}
                    className="rounded-[6px] border border-[var(--play-control)] bg-[var(--play-field)] px-2.5 py-1.5 outline-none"
                  />
                </label>
              </div>
            ) : null}
          </div>

          {/* Mode + Search */}
          <div className="mt-auto flex items-center justify-between gap-3 border-t border-[var(--play-hairline)] pt-4">
            <div className="flex items-center gap-2">
              <span className="text-[13px] text-[var(--play-subtle)]">Mode</span>
              <Popover>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    aria-label={`Mode: ${modeLabel}`}
                    className="group inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[var(--play-control)] bg-[var(--play-surface)] px-2.5 text-[13px] font-medium"
                  >
                    {modeLabel}
                    <ChevronDown className="size-3.5 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
                  </button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-64 rounded-[10px] p-1.5">
                  {SEARCH_MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => patch({ mode: m.id as SearchMode })}
                      className={cn(
                        "flex w-full flex-col rounded-[6px] px-2.5 py-2 text-left hover:bg-muted",
                        form.mode === m.id && "bg-muted",
                      )}
                    >
                      <span className="text-[13px] font-medium">{m.label}</span>
                      <span className="text-[11px] text-muted-foreground">
                        {m.description}
                      </span>
                    </button>
                  ))}
                </PopoverContent>
              </Popover>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-8 items-center gap-2 rounded-[6px] bg-primary px-3 font-mono text-[12px] uppercase tracking-[0.04em] text-primary-foreground transition-transform motion-safe:active:scale-[0.98] disabled:opacity-60"
            >
              Search
              <span className="pointer-coarse:hidden inline-flex items-center gap-0.5 rounded-[4px] bg-primary-foreground/15 px-1 py-0.5 text-[10px] normal-case tracking-normal opacity-90">
                ⌘
                <CornerDownLeft className="size-2.5" />
              </span>
            </button>
          </div>
        </form>
      </section>

      {/* Results column */}
      <section
        aria-label="Request and results"
        className="flex min-h-0 flex-1 flex-col overflow-hidden border-t border-[var(--play-hairline)] p-5 lg:border-t-0 lg:border-l lg:border-[var(--play-hairline)] lg:p-6 lg:pl-8"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <ViewToggle value={view} onChange={setView} />
        </div>

        {view === "machine" ? (
          <MachinePane
            form={form}
            showDefaults={showDefaults}
            onShowDefaultsChange={setShowDefaults}
          />
        ) : (
          <HumanResults
            results={results}
            loading={loading}
            error={error}
            elapsedMs={elapsedMs}
            emptyHint={
              ran
                ? "No results for this query."
                : "Run a search to see human-readable results here."
            }
          />
        )}
      </section>
    </div>
  );
}
