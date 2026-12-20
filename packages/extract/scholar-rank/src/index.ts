/**
 * OpenAlex scholar rankings as a compact CSV (name, h-index, field id,
 * subfield id, rating, ranking) plus a sibling label map. The scrape CLI
 * lives in `../scholar-rank.ts`.
 */
export {
  OPENALEX_FIELD_IDS,
  SCHOLAR_CSV_COLUMNS,
  buildScholarCsvArtifacts,
  buildScholarCsvRows,
  compressLabeledScholarRows,
  escapeCsvField,
  formatScholarLabels,
  formatScholarsCsv,
  parseScholarLabels,
  parseScholarsCsv,
  resolveScholarLabels,
  scholarRowToCsvLine,
  splitCsvLine,
  type DisciplineInput,
  type LabeledScholarRow,
  type RankedScholarInput,
  type ScholarCsvColumn,
  type ScholarCsvRow,
  type ScholarLabelMaps,
} from "./csv";
