# `@debate-ai/scholar-rank`

OpenAlex scholar rankings by field and subfield, stored as a **compact CSV**
plus a sibling **label map** so discipline names are not repeated on every row.

## Committed artifacts

`out/scholars.csv` columns:

| Column | Meaning |
| --- | --- |
| `name` | Scholar display name |
| `h_index` | OpenAlex h-index |
| `field` | Compact field id (see `scholar-labels.json`) |
| `subfield` | Compact subfield id, or empty for the few field-only rows |
| `subfield_rating` | Tier score within that ranking (e.g. `9.9`) |
| `subfield_ranking` | 1-based rank within that subfield (or field) |

`out/scholar-labels.json` schema:

```json
{
  "fields": { "<id>": "<OpenAlex field display name>", "...": "..." },
  "subfields": { "<id>": "<subfield display name>", "...": "..." }
}
```

- **fields** use OpenAlex top-level field ids (`11`–`36`).
- **subfields** use dense `1…n` ids assigned alphabetically when rebuilding from
  labels (the scrape path prefers OpenAlex subfield ids when the API returns them).

Scrape intermediates (`authors.ndjson`, `results.json`, per-field JSON, logs, cursor) are gitignored and rebuilt locally.

## Scrape / rebuild

```bash
export OPENALEX_API_KEY=…   # free key: https://openalex.org
bun scholar-rank.ts         # scrape + write out/scholars.csv + scholar-labels.json
bun scholar-rank.ts --classify-only   # rebuild artifacts from local authors.ndjson
```

## Library

```ts
import {
  parseScholarsCsv,
  parseScholarLabels,
  resolveScholarLabels,
} from "@debate-ai/scholar-rank";

const rows = parseScholarsCsv(csvText);
const labels = parseScholarLabels(labelsJson);
const { field, subfield } = resolveScholarLabels(rows[0], labels);
```
