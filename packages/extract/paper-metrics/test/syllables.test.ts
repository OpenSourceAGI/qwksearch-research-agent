import { describe, expect, it } from "vitest"
import { countWordSyllables } from "../src/syllables"

describe("countWordSyllables", () => {
  it.each([
    ["cat", 1],
    ["the", 1],
    ["water", 2],
    ["table", 2],
    ["interpersonal", 5],
    ["queen", 1],
    ["nation", 2],
    ["walked", 1],
    ["wanted", 2],
    ["boxes", 2],
    ["make", 1],
    ["doing", 2],
    ["didn't", 2],
  ])("%s -> %i", (word, expected) => {
    expect(countWordSyllables(word)).toBe(expected)
  })

  it.each([
    ["people", 2],
    ["family", 3],
    ["business", 2],
    ["idea", 3],
  ])("uses the exception table for %s", (word, expected) => {
    expect(countWordSyllables(word)).toBe(expected)
  })

  it("is case-insensitive", () => {
    expect(countWordSyllables("PEOPLE")).toBe(countWordSyllables("people"))
    expect(countWordSyllables("Interpersonal")).toBe(5)
  })

  it("normalises curly apostrophes", () => {
    expect(countWordSyllables("didn’t")).toBe(countWordSyllables("didn't"))
  })

  it("counts digits as one syllable and symbol-only input as zero", () => {
    expect(countWordSyllables("2026")).toBe(1)
    expect(countWordSyllables("")).toBe(0)
    expect(countWordSyllables("---")).toBe(0)
    expect(countWordSyllables("'")).toBe(0)
  })

  it("ignores punctuation around a word", () => {
    expect(countWordSyllables("water,")).toBe(2)
    expect(countWordSyllables("(table)")).toBe(2)
  })

  it("never returns less than one for a real word", () => {
    for (const w of ["e", "ee", "rhythm", "sh", "ed", "es", "eee", "bcdfg"]) {
      expect(countWordSyllables(w), w).toBeGreaterThanOrEqual(1)
    }
  })

  it("handles very long words without throwing", () => {
    expect(countWordSyllables("a".repeat(10_000))).toBeGreaterThanOrEqual(1)
  })
})
