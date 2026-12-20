import { describe, expect, it } from "vite-plus/test";
import {
  buildScholarCsvArtifacts,
  compressLabeledScholarRows,
  formatScholarLabels,
  formatScholarsCsv,
  parseScholarLabels,
  parseScholarsCsv,
  resolveScholarLabels,
  type DisciplineInput,
} from "../src/csv";

const sample: DisciplineInput[] = [
  {
    kind: "subfield",
    id: "1402",
    name: "Accounting",
    scholars: [
      {
        id: "A1",
        display_name: "Robert S. Kaplan",
        h_index: 92,
        rank: 1,
        score: 9.9,
        primary_field_id: "14",
      },
      {
        id: "A2",
        display_name: 'Ada "Quoted" Name',
        h_index: 40,
        rank: 2,
        score: 9.8,
        primary_field_id: "14",
      },
    ],
  },
  {
    kind: "field",
    id: "14",
    name: "Business, Management and Accounting",
    scholars: [
      {
        id: "A1",
        display_name: "Robert S. Kaplan",
        h_index: 92,
        rank: 10,
        score: 8.5,
        primary_field_id: "14",
      },
    ],
  },
  {
    kind: "field",
    id: "26",
    name: "Mathematics",
    scholars: [
      {
        id: "A3",
        display_name: "Field Only Scholar",
        h_index: 55,
        rank: 3,
        score: 9.5,
        primary_field_id: "26",
      },
    ],
  },
];

describe("scholar CSV", () => {
  it("emits id rows plus field/subfield label maps", () => {
    const { rows, labels } = buildScholarCsvArtifacts(sample);
    expect(rows).toEqual([
      {
        name: "Robert S. Kaplan",
        h_index: 92,
        field: "14",
        subfield: "1402",
        subfield_rating: 9.9,
        subfield_ranking: 1,
      },
      {
        name: 'Ada "Quoted" Name',
        h_index: 40,
        field: "14",
        subfield: "1402",
        subfield_rating: 9.8,
        subfield_ranking: 2,
      },
      {
        name: "Field Only Scholar",
        h_index: 55,
        field: "26",
        subfield: "",
        subfield_rating: 9.5,
        subfield_ranking: 3,
      },
    ]);
    expect(labels.fields).toEqual({
      "14": "Business, Management and Accounting",
      "26": "Mathematics",
    });
    expect(labels.subfields).toEqual({ "1402": "Accounting" });
    expect(resolveScholarLabels(rows[0], labels)).toEqual({
      field: "Business, Management and Accounting",
      subfield: "Accounting",
    });
  });

  it("round-trips through CSV text with quoted names and bare ids", () => {
    const { rows, labels } = buildScholarCsvArtifacts(sample);
    const text = formatScholarsCsv(rows);
    expect(text.startsWith("name,h_index,field,subfield,subfield_rating,subfield_ranking\n")).toBe(true);
    expect(text).not.toContain("Business, Management and Accounting");
    expect(text).toContain('"Ada ""Quoted"" Name"');
    expect(text).toContain(",14,1402,");
    expect(parseScholarsCsv(text)).toEqual(rows);
    expect(parseScholarLabels(formatScholarLabels(labels))).toEqual(labels);
  });

  it("compresses legacy label rows into OpenAlex field ids and dense subfield ids", () => {
    const { rows, labels } = compressLabeledScholarRows([
      {
        name: "A",
        h_index: 10,
        field: "Medicine",
        subfield: "Cardiology",
        subfield_rating: 9.9,
        subfield_ranking: 1,
      },
      {
        name: "B",
        h_index: 9,
        field: "Medicine",
        subfield: "Allergy",
        subfield_rating: 9.8,
        subfield_ranking: 1,
      },
    ]);
    expect(labels.fields).toEqual({ "27": "Medicine" });
    expect(labels.subfields).toEqual({ "1": "Allergy", "2": "Cardiology" });
    expect(rows.map((r) => [r.field, r.subfield])).toEqual([
      ["27", "1"],
      ["27", "2"],
    ]);
  });

  it("rejects a wrong header", () => {
    expect(() => parseScholarsCsv("a,b,c\n1,2,3\n")).toThrow(/header must be/);
  });
});
