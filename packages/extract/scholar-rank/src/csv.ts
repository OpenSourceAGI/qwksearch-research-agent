/**
 * Compact scholar ranking CSV: one row per ranked placement. Field and
 * subfield columns store compact string ids; labels live in a sibling JSON
 * map (`scholar-labels.json`) so long discipline names are not repeated.
 */

export const SCHOLAR_CSV_COLUMNS = [
  "name",
  "h_index",
  "field",
  "subfield",
  "subfield_rating",
  "subfield_ranking",
] as const;

export type ScholarCsvColumn = (typeof SCHOLAR_CSV_COLUMNS)[number];

/** Id → display-name tables written next to the CSV. */
export interface ScholarLabelMaps {
  fields: Record<string, string>;
  subfields: Record<string, string>;
}

export interface ScholarCsvRow {
  name: string;
  h_index: number;
  /** Compact field id (see `ScholarLabelMaps.fields`). */
  field: string;
  /** Compact subfield id, or empty for field-only rows. */
  subfield: string;
  /** Tier score within the subfield (or field when no subfield), e.g. 9.9. */
  subfield_rating: number;
  /** 1-based rank within the subfield (or field when no subfield). */
  subfield_ranking: number;
}

/** Escape one CSV field (RFC 4180-ish: quote when needed). */
export function escapeCsvField(value: string | number): string {
  const text = String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function scholarRowToCsvLine(row: ScholarCsvRow): string {
  return [
    escapeCsvField(row.name),
    escapeCsvField(row.h_index),
    escapeCsvField(row.field),
    escapeCsvField(row.subfield),
    escapeCsvField(row.subfield_rating),
    escapeCsvField(row.subfield_ranking),
  ].join(",");
}

export function formatScholarsCsv(rows: readonly ScholarCsvRow[]): string {
  const header = SCHOLAR_CSV_COLUMNS.join(",");
  if (rows.length === 0) return `${header}\n`;
  return `${header}\n${rows.map(scholarRowToCsvLine).join("\n")}\n`;
}

export function formatScholarLabels(labels: ScholarLabelMaps): string {
  return `${JSON.stringify(labels, null, 2)}\n`;
}

export function parseScholarLabels(text: string): ScholarLabelMaps {
  const parsed = JSON.parse(text) as Partial<ScholarLabelMaps>;
  if (
    !parsed ||
    typeof parsed !== "object" ||
    !parsed.fields ||
    typeof parsed.fields !== "object" ||
    !parsed.subfields ||
    typeof parsed.subfields !== "object"
  ) {
    throw new Error("scholar-labels.json must have fields and subfields objects");
  }
  return {
    fields: Object.fromEntries(
      Object.entries(parsed.fields).map(([id, label]) => [String(id), String(label)]),
    ),
    subfields: Object.fromEntries(
      Object.entries(parsed.subfields).map(([id, label]) => [String(id), String(label)]),
    ),
  };
}

/** Resolve CSV ids to display labels; unknown ids pass through unchanged. */
export function resolveScholarLabels(
  row: ScholarCsvRow,
  labels: ScholarLabelMaps,
): { field: string; subfield: string } {
  return {
    field: row.field ? (labels.fields[row.field] ?? row.field) : "",
    subfield: row.subfield ? (labels.subfields[row.subfield] ?? row.subfield) : "",
  };
}

/** Minimal CSV line split that understands quoted commas and `""` escapes. */
export function splitCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      continue;
    }
    if (ch === ",") {
      fields.push(current);
      current = "";
      continue;
    }
    current += ch;
  }
  fields.push(current);
  return fields;
}

export function parseScholarsCsv(text: string): ScholarCsvRow[] {
  const lines = text.split(/\r?\n/).filter((line) => line.length > 0);
  if (lines.length === 0) return [];
  const header = splitCsvLine(lines[0]);
  const expected = [...SCHOLAR_CSV_COLUMNS];
  if (header.length !== expected.length || expected.some((col, i) => header[i] !== col)) {
    throw new Error(`scholars.csv header must be ${expected.join(",")}`);
  }
  const rows: ScholarCsvRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const fields = splitCsvLine(lines[i]);
    if (fields.length !== expected.length) {
      throw new Error(`scholars.csv line ${i + 1}: expected ${expected.length} fields, got ${fields.length}`);
    }
    rows.push({
      name: fields[0],
      h_index: Number(fields[1]),
      field: fields[2],
      subfield: fields[3],
      subfield_rating: Number(fields[4]),
      subfield_ranking: Number(fields[5]),
    });
  }
  return rows;
}

export interface RankedScholarInput {
  id: string;
  display_name: string;
  h_index: number;
  rank: number;
  score: number;
  /** Compact primary-field id written to the CSV `field` column. */
  primary_field_id?: string | null;
}

export interface DisciplineInput {
  kind: "field" | "subfield";
  /** Compact id written to CSV (OpenAlex id when known). */
  id: string;
  name: string;
  scholars: RankedScholarInput[];
}

/**
 * Flatten ranked field/subfield groups into slim CSV rows (ids only) plus the
 * label tables. Prefers subfield placements; scholars who only appear under a
 * field get one row with an empty subfield and that field's rank/score.
 */
export function buildScholarCsvArtifacts(disciplines: Iterable<DisciplineInput>): {
  rows: ScholarCsvRow[];
  labels: ScholarLabelMaps;
} {
  const fields: Record<string, string> = {};
  const subfields: Record<string, string> = {};
  const subfieldIds = new Set<string>();
  const rows: ScholarCsvRow[] = [];

  for (const disc of disciplines) {
    if (disc.kind === "field") {
      fields[disc.id] = disc.name;
    } else {
      subfields[disc.id] = disc.name;
    }
  }

  for (const disc of disciplines) {
    if (disc.kind !== "subfield") continue;
    for (const s of disc.scholars) {
      const fieldId = s.primary_field_id ?? "";
      subfieldIds.add(s.id);
      rows.push({
        name: s.display_name,
        h_index: s.h_index,
        field: fieldId,
        subfield: disc.id,
        subfield_rating: s.score,
        subfield_ranking: s.rank,
      });
    }
  }

  const fieldOnlySeen = new Set<string>();
  for (const disc of disciplines) {
    if (disc.kind !== "field") continue;
    for (const s of disc.scholars) {
      if (subfieldIds.has(s.id) || fieldOnlySeen.has(s.id)) continue;
      fieldOnlySeen.add(s.id);
      rows.push({
        name: s.display_name,
        h_index: s.h_index,
        field: disc.id,
        subfield: "",
        subfield_rating: s.score,
        subfield_ranking: s.rank,
      });
    }
  }

  rows.sort(
    (a, b) =>
      Number(a.subfield === "") - Number(b.subfield === "") ||
      a.subfield.localeCompare(b.subfield, undefined, { numeric: true }) ||
      a.subfield_ranking - b.subfield_ranking ||
      a.name.localeCompare(b.name),
  );

  return {
    rows,
    labels: {
      fields: sortRecordByNumericKey(fields),
      subfields: sortRecordByNumericKey(subfields),
    },
  };
}

/** @deprecated Prefer `buildScholarCsvArtifacts`; kept for callers that only need rows. */
export function buildScholarCsvRows(disciplines: Iterable<DisciplineInput>): ScholarCsvRow[] {
  return buildScholarCsvArtifacts(disciplines).rows;
}

/**
 * OpenAlex top-level field ids (same table as the scrape CLI). Used when
 * compressing a legacy CSV that still stores full field names.
 */
export const OPENALEX_FIELD_IDS: Record<number, string> = {
  11: "Agricultural and Biological Sciences",
  12: "Arts and Humanities",
  13: "Biochemistry, Genetics and Molecular Biology",
  14: "Business, Management and Accounting",
  15: "Chemical Engineering",
  16: "Chemistry",
  17: "Computer Science",
  18: "Decision Sciences",
  19: "Earth and Planetary Sciences",
  20: "Economics, Econometrics and Finance",
  21: "Energy",
  22: "Engineering",
  23: "Environmental Science",
  24: "Immunology and Microbiology",
  25: "Materials Science",
  26: "Mathematics",
  27: "Medicine",
  28: "Neuroscience",
  29: "Nursing",
  30: "Pharmacology, Toxicology and Pharmaceutics",
  31: "Physics and Astronomy",
  32: "Psychology",
  33: "Social Sciences",
  34: "Veterinary",
  35: "Dentistry",
  36: "Health Professions",
};

const FIELD_ID_BY_NAME = new Map(
  Object.entries(OPENALEX_FIELD_IDS).map(([id, name]) => [name.toLowerCase(), id]),
);

export interface LabeledScholarRow {
  name: string;
  h_index: number;
  field: string;
  subfield: string;
  subfield_rating: number;
  subfield_ranking: number;
}

/**
 * Turn rows that still carry full field/subfield labels into id-based CSV rows
 * plus label maps. Fields use OpenAlex ids when the name matches; subfields get
 * dense 1-based ids in alphabetical order (stable across regenerations of the
 * same label set). Optional `knownSubfieldIds` lets the scrape path keep
 * OpenAlex subfield ids.
 */
export function compressLabeledScholarRows(
  labeledRows: readonly LabeledScholarRow[],
  knownSubfieldIds?: ReadonlyMap<string, string>,
): { rows: ScholarCsvRow[]; labels: ScholarLabelMaps } {
  const fieldLabels = new Map<string, string>();
  const subfieldLabels = new Map<string, string>();

  for (const row of labeledRows) {
    if (row.field) {
      const id = FIELD_ID_BY_NAME.get(row.field.toLowerCase());
      if (!id) {
        throw new Error(`unknown OpenAlex field label: ${row.field}`);
      }
      fieldLabels.set(id, OPENALEX_FIELD_IDS[Number(id)]);
    }
  }

  const uniqueSubs = [...new Set(labeledRows.map((r) => r.subfield).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b),
  );
  let nextSeq = 1;
  for (const name of uniqueSubs) {
    const known = knownSubfieldIds?.get(name);
    const id = known ?? String(nextSeq++);
    // Keep sequential counter moving past any numeric known ids so later
    // fallbacks stay unique when a mix of known/unknown appears.
    if (known && /^\d+$/.test(known)) {
      nextSeq = Math.max(nextSeq, Number(known) + 1);
    }
    subfieldLabels.set(id, name);
  }

  const subIdByName = new Map([...subfieldLabels.entries()].map(([id, name]) => [name, id]));

  const rows: ScholarCsvRow[] = labeledRows.map((row) => ({
    name: row.name,
    h_index: row.h_index,
    field: row.field ? (FIELD_ID_BY_NAME.get(row.field.toLowerCase()) ?? "") : "",
    subfield: row.subfield ? (subIdByName.get(row.subfield) ?? "") : "",
    subfield_rating: row.subfield_rating,
    subfield_ranking: row.subfield_ranking,
  }));

  rows.sort(
    (a, b) =>
      Number(a.subfield === "") - Number(b.subfield === "") ||
      a.subfield.localeCompare(b.subfield, undefined, { numeric: true }) ||
      a.subfield_ranking - b.subfield_ranking ||
      a.name.localeCompare(b.name),
  );

  return {
    rows,
    labels: {
      fields: sortRecordByNumericKey(Object.fromEntries(fieldLabels)),
      subfields: sortRecordByNumericKey(Object.fromEntries(subfieldLabels)),
    },
  };
}

function sortRecordByNumericKey(record: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(record).sort(([a], [b]) => {
      const na = Number(a);
      const nb = Number(b);
      if (Number.isFinite(na) && Number.isFinite(nb) && String(na) === a && String(nb) === b) {
        return na - nb;
      }
      return a.localeCompare(b);
    }),
  );
}
