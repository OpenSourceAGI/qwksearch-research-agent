/**
 * Playground extract request builder for `/play/extract`.
 * Maps onto GET `/api/doc/article?url=…` (Tractor / extract-webpage path).
 */

export type ExtractMode = "balanced" | "full";

export interface PlaygroundExtractForm {
  /** Public http(s) URL to extract. */
  url: string;
  /** Optional natural-language focus (shown in Machine JSON; not sent to article GET). */
  objective: string;
  /** balanced = default article extract; full hints prefer fuller HTML when available. */
  mode: ExtractMode;
}

export interface PlaygroundExtractRequestBody {
  url: string;
  objective?: string;
  mode: ExtractMode;
}

export const EXTRACT_MODES: {
  id: ExtractMode;
  label: string;
  description: string;
}[] = [
  {
    id: "balanced",
    label: "Balanced",
    description: "Main-content HTML + citation metadata",
  },
  {
    id: "full",
    label: "Full",
    description: "Prefer fuller page body when the extractor returns it",
  },
];

export const DEFAULT_EXTRACT_FORM: PlaygroundExtractForm = {
  url: "",
  objective: "",
  mode: "balanced",
};

export const EXTRACT_TRY_TEMPLATES = [
  {
    label: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Large_language_model",
  },
  {
    label: "News article",
    url: "https://www.bbc.com/news",
  },
  {
    label: "Docs page",
    url: "https://qwksearch.com/docs/reader",
  },
] as const;

export const EXTRACT_GHOST_URL =
  "https://en.wikipedia.org/wiki/Large_language_model";

export function buildExtractRequestBody(
  form: PlaygroundExtractForm,
): PlaygroundExtractRequestBody {
  const body: PlaygroundExtractRequestBody = {
    url: form.url.trim(),
    mode: form.mode,
  };
  const objective = form.objective.trim();
  if (objective) body.objective = objective;
  return body;
}

/**
 * Machine-pane document for extract. `objective` is documented for agents but
 * the live route only needs `url` (+ optional mode) to call `/doc/article`.
 */
export function buildExtractMachineDocument(
  form: PlaygroundExtractForm,
  options: { showDefaults?: boolean; endpoint?: string } = {},
): { method: string; url: string; body: Record<string, unknown> } {
  const endpoint = options.endpoint ?? "/api/play/extract";
  const full = buildExtractRequestBody(form);
  const body: Record<string, unknown> = { url: full.url };

  if (options.showDefaults) {
    body.objective = full.objective ?? "";
    body.mode = full.mode;
  } else {
    if (full.objective) body.objective = full.objective;
    if (full.mode !== "balanced") body.mode = full.mode;
  }

  return { method: "POST", url: endpoint, body };
}

export function formatExtractMachineSource(
  doc: { method: string; url: string; body: Record<string, unknown> },
): string {
  return `${doc.method} ${doc.url}\n${JSON.stringify(doc.body, null, 2)}`;
}

/** Map playground POST body → `/api/doc/article` query params. */
export function playgroundExtractToArticleParams(
  body: PlaygroundExtractRequestBody,
): URLSearchParams {
  const params = new URLSearchParams();
  params.set("url", body.url.trim());
  return params;
}

export function isValidExtractUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}
