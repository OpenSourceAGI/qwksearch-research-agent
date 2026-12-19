/**
 * Local-only source inspection for DSQA / HLE. The wrapper never downloads
 * corpora and never accepts an http(s) source URL.
 */

import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { DSQA_PINNED_SHA256 } from "./catalog";
import type { ParallelSearchSuite, SourceInspection } from "./types";

const DSQA_COLUMNS = ["problem", "problem_category", "answer", "answer_type"] as const;

function looksLikeRemote(path: string): boolean {
  return /^[a-z][a-z0-9+.-]*:/i.test(path) && !/^[a-zA-Z]:[\\/]/.test(path);
}

export function sha256File(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

export function assertLocalSourcePath(source: string): string {
  if (!source || !source.trim()) {
    throw new Error("A local source path is required. DSQA and HLE corpora are not bundled.");
  }
  if (looksLikeRemote(source.trim())) {
    throw new Error(
      "Dataset corpora must stay local. ACE-BENCH does not download or redistribute HLE or DSQA.",
    );
  }
  const resolved = resolve(source);
  let st;
  try {
    st = statSync(resolved);
  } catch {
    throw new Error(`Local source is missing: ${resolved}`);
  }
  if (!st.isFile()) {
    throw new Error("Local source must be a regular file");
  }
  return resolved;
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') {
      quoted = true;
      continue;
    }
    if (ch === ",") {
      row.push(field);
      field = "";
      continue;
    }
    if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      continue;
    }
    if (ch !== "\r") field += ch;
  }
  if (quoted) throw new Error("Unclosed quoted CSV field");
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.length > 0));
}

function inspectDsqa(text: string): number {
  const rows = parseCsv(text);
  const header = rows[0];
  if (!header || header.length !== DSQA_COLUMNS.length) {
    throw new Error("Unexpected DSQA source columns");
  }
  const names = new Set(header);
  for (const col of DSQA_COLUMNS) {
    if (!names.has(col)) throw new Error("Unexpected DSQA source columns");
  }
  return rows.length - 1;
}

function inspectHle(text: string): { selected: number; excludedImageRows: number } {
  let selected = 0;
  let excludedImageRows = 0;
  const lines = text.split(/\n/);
  for (const line of lines) {
    if (!line.trim()) continue;
    const row = JSON.parse(line) as { image?: unknown };
    if (typeof row.image !== "string") {
      throw new Error("HLE rows must include a string image field");
    }
    if (row.image === "") selected += 1;
    else excludedImageRows += 1;
  }
  return { selected, excludedImageRows };
}

export function inspectBenchmarkSource(
  suite: ParallelSearchSuite,
  source: string,
  opts: { synthetic?: boolean; sourceSha256?: string } = {},
): SourceInspection {
  const path = assertLocalSourcePath(source);
  const sha256 = sha256File(path);
  const text = readFileSync(path, "utf8");
  const synthetic = Boolean(opts.synthetic);

  if (suite === "dsqa") {
    const expected = synthetic ? opts.sourceSha256 : DSQA_PINNED_SHA256;
    if (!expected) {
      throw new Error("Synthetic DSQA sources require sourceSha256");
    }
    if (sha256 !== expected) {
      throw new Error("Local source checksum does not match the pinned export");
    }
    return {
      suite,
      path,
      sha256,
      selected: inspectDsqa(text),
      synthetic,
    };
  }

  if (!opts.sourceSha256) {
    throw new Error("HLE sources require sourceSha256 of the local JSONL export");
  }
  if (sha256 !== opts.sourceSha256) {
    throw new Error("Local source checksum does not match the pinned export");
  }
  const hle = inspectHle(text);
  if (hle.selected === 0) {
    throw new Error("Source has no selected text questions");
  }
  return {
    suite,
    path,
    sha256,
    selected: hle.selected,
    excludedImageRows: hle.excludedImageRows,
    synthetic,
  };
}
