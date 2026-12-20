import { describe, expect, it } from "vitest"
import {
  DASH,
  READABILITY_COLORS,
  formatDate,
  formatReadability,
  formatReadingTime,
  pageInfoRows,
  readabilityRows,
} from "../src/format"
import { getTextMetrics } from "../src/metrics"

describe("formatReadingTime", () => {
  it.each([
    [0, "under a minute"],
    [0.5, "under a minute"],
    [1, "1 min"],
    [12, "12 min"],
  ])("%s -> %s", (minutes, expected) => {
    expect(formatReadingTime(minutes)).toBe(expected)
  })
})

describe("formatDate", () => {
  it("formats Date objects and ISO strings", () => {
    expect(formatDate(new Date(2026, 10, 26))).toBe("Nov 26, 2026")
    expect(formatDate("2026-11-26T12:00:00")).toBe("Nov 26, 2026")
  })

  it.each([undefined, "", "not a date", new Date("nope")])("returns null for %s", (value) => {
    expect(formatDate(value as never)).toBeNull()
  })
})

describe("pageInfoRows", () => {
  const base = { words: 1234, readingMinutes: 5, characters: 6789 }

  it("always lists words, reading time and characters", () => {
    expect(pageInfoRows({ stats: base })).toEqual([
      ["Words", "1,234"],
      ["Reading time", "5 min"],
      ["Characters", "6,789"],
    ])
  })

  it("shows Sentences even when zero, but only when counted", () => {
    expect(pageInfoRows({ stats: { ...base, sentences: 0 } })).toContainEqual(["Sentences", "0"])
    expect(pageInfoRows({ stats: base }).map(([l]) => l)).not.toContain("Sentences")
  })

  it("omits optional counts that are zero or missing", () => {
    const labels = pageInfoRows({ stats: { ...base, sections: 0, links: 3, tables: undefined } }).map(([l]) => l)
    expect(labels).toContain("Links")
    expect(labels).not.toContain("Sections")
    expect(labels).not.toContain("Tables")
  })

  it("keeps the documented row order", () => {
    const rows = pageInfoRows({
      stats: {
        ...base,
        sentences: 1,
        sections: 1,
        headings: 1,
        paragraphs: 1,
        links: 1,
        figures: 1,
        tables: 1,
        codeBlocks: 1,
        citations: 1,
        highlights: 1,
      },
      showHighlights: true,
      lastUpdated: "2026-01-02T12:00:00",
    })
    expect(rows.map(([l]) => l)).toEqual([
      "Words",
      "Reading time",
      "Characters",
      "Sentences",
      "Sections",
      "Headings",
      "Paragraphs",
      "Links",
      "Figures",
      "Tables",
      "Code blocks",
      "Citations",
      "Highlights",
      "Last updated",
    ])
  })

  it("hides highlights unless showHighlights is set", () => {
    const stats = { ...base, highlights: 4 }
    expect(pageInfoRows({ stats }).map(([l]) => l)).not.toContain("Highlights")
    expect(pageInfoRows({ stats, showHighlights: true })).toContainEqual(["Highlights", "4"])
    expect(pageInfoRows({ stats: base, showHighlights: true }).map(([l]) => l)).not.toContain("Highlights")
  })

  it("adds Last updated only for a valid date", () => {
    expect(pageInfoRows({ stats: base, lastUpdated: "garbage" }).map(([l]) => l)).not.toContain("Last updated")
    expect(pageInfoRows({ stats: base, lastUpdated: "2026-11-26T12:00:00" }).at(-1)).toEqual(["Last updated", "Nov 26, 2026"])
  })

  it("uses thousands separators for large counts", () => {
    expect(pageInfoRows({ stats: { ...base, words: 1_000_000 } })[0]).toEqual(["Words", "1,000,000"])
  })
})

describe("readabilityRows", () => {
  it("returns eight rows in order with dashes for uncomputable scores", () => {
    const rows = readabilityRows(getTextMetrics(""))
    expect(rows).toHaveLength(8)
    expect(rows[0]![0]).toBe("Flesch Reading Ease")
    expect(rows[7]![0]).toBe("Text standard (grade)")
    expect(rows.every(([, v]) => v === DASH)).toBe(true)
  })

  it("formats scores to one decimal and the text standard as a whole grade", () => {
    const text = Array.from({ length: 6 }, () => "The quick brown fox jumps over the lazy dog near the river bank.").join(" ")
    const metrics = getTextMetrics(text)
    const rows = Object.fromEntries(readabilityRows(metrics))
    expect(rows["Flesch Reading Ease"]).toBe(metrics.fleschReadingEase!.toFixed(1))
    expect(rows["Text standard (grade)"]).toBe(String(metrics.textStandard))
    expect(rows["Text standard (grade)"]).not.toContain(".")
  })

  it("treats null and undefined values as dashes", () => {
    const metrics = { ...getTextMetrics(""), gunningFog: undefined } as never
    expect(Object.fromEntries(readabilityRows(metrics))["Gunning Fog"]).toBe(DASH)
  })
})

describe("formatReadability", () => {
  it("shows score and label", () => {
    expect(formatReadability({ readabilityScore: 36, readabilityLabel: "Difficult" })).toBe("36/100 Difficult")
  })

  it("shows a dash when there is no score, even for a score of 0 being valid", () => {
    expect(formatReadability({ readabilityScore: null, readabilityLabel: null } as never)).toBe(DASH)
    expect(formatReadability({ readabilityScore: 0, readabilityLabel: "Very Confusing" })).toBe("0/100 Very Confusing")
  })
})

describe("READABILITY_COLORS", () => {
  it("has a valid hex colour for every band", () => {
    expect(Object.keys(READABILITY_COLORS)).toHaveLength(7)
    for (const colour of Object.values(READABILITY_COLORS)) expect(colour).toMatch(/^#[0-9a-f]{6}$/)
  })
})
