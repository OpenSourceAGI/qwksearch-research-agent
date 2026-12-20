import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vite-plus/test";
import {
  parseScholarLabels,
  parseScholarsCsv,
  resolveScholarLabels,
  SCHOLAR_CSV_COLUMNS,
} from "../src/csv";

const OUT = path.join(import.meta.dirname, "../out");
const CSV_PATH = path.join(OUT, "scholars.csv");
const LABELS_PATH = path.join(OUT, "scholar-labels.json");

describe("committed scholars.csv + scholar-labels.json", () => {
  it("parses id columns and resolves every field/subfield label", () => {
    const rows = parseScholarsCsv(readFileSync(CSV_PATH, "utf8"));
    const labels = parseScholarLabels(readFileSync(LABELS_PATH, "utf8"));
    expect(rows.length).toBeGreaterThan(10_000);
    expect(SCHOLAR_CSV_COLUMNS).toEqual([
      "name",
      "h_index",
      "field",
      "subfield",
      "subfield_rating",
      "subfield_ranking",
    ]);
    expect(Object.keys(labels.fields).length).toBeGreaterThan(10);
    expect(Object.keys(labels.subfields).length).toBeGreaterThan(100);

    const top = rows.find((row) => row.subfield_ranking === 1 && row.subfield);
    expect(top?.name.length).toBeGreaterThan(0);
    expect(top?.h_index).toBeGreaterThan(0);
    expect(top?.field.length).toBeGreaterThan(0);
    expect(/^\d+$/.test(top!.field)).toBe(true);
    expect(/^\d+$/.test(top!.subfield)).toBe(true);
    expect(top?.subfield_rating).toBeGreaterThan(0);

    const resolved = resolveScholarLabels(top!, labels);
    expect(resolved.field.length).toBeGreaterThan(0);
    expect(resolved.subfield.length).toBeGreaterThan(0);
    expect(labels.fields[top!.field]).toBe(resolved.field);
    expect(labels.subfields[top!.subfield]).toBe(resolved.subfield);

    for (const row of rows) {
      if (row.field) expect(labels.fields[row.field]).toBeTruthy();
      if (row.subfield) expect(labels.subfields[row.subfield]).toBeTruthy();
    }
  });
});
