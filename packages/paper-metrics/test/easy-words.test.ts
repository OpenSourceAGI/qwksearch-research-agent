import { describe, expect, it } from "vitest"
import { easyWords } from "../src/easy-words"

describe("easyWords", () => {
  const words = easyWords()

  it("returns the same cached set on each call", () => {
    expect(easyWords()).toBe(words)
  })

  it("has roughly the 2,941 Dale-Chall words", () => {
    expect(words.size).toBeGreaterThan(2800)
    expect(words.size).toBeLessThan(3100)
  })

  it.each(["a", "the", "water", "yourselves", "can't", "we've", "bow-wow"])("contains %s", (w) => {
    expect(words.has(w)).toBe(true)
  })

  it.each(["epistemology", "photosynthesis", ""])("does not contain %j", (w) => {
    expect(words.has(w)).toBe(false)
  })

  it("is all lowercase with no empty or padded entries", () => {
    for (const w of words) {
      expect(w).toBe(w.trim())
      expect(w).toBe(w.toLowerCase())
      expect(w.length).toBeGreaterThan(0)
    }
  })
})
