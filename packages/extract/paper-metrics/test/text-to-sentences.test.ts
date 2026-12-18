import { describe, expect, it } from "vitest"
import { splitTextToSentences } from "../src/text-to-sentences"

const raw = { minSize: 0, maxSize: Infinity, splitOnHtmlTags: false }

describe("splitTextToSentences", () => {
  it("returns nothing for empty or blank input", () => {
    expect(splitTextToSentences("")).toEqual([])
    expect(splitTextToSentences("   \n ")).toEqual([])
  })

  it("does not split on abbreviations, initials or acronyms", () => {
    expect(splitTextToSentences("Dr. Smith met Mr. Jones and J. R. R. Tolkien in the U.S. in May. They talked.", raw)).toEqual([
      "Dr. Smith met Mr. Jones and J. R. R. Tolkien in the U.S. in May.",
      "They talked.",
    ])
  })

  it("does not split on decimals, versions or URLs", () => {
    expect(splitTextToSentences("Pi is 3.14 and v1.2.3 is out. See example.com. Next.", raw)).toEqual([
      "Pi is 3.14 and v1.2.3 is out.",
      "See example.com.",
      "Next.",
    ])
  })

  it("treats the ellipsis character like three dots", () => {
    expect(splitTextToSentences("Wait\u2026 then it rang. Fin.", raw)).toEqual(["Wait... then it rang.", "Fin."])
    expect(splitTextToSentences("Wait\u2026 Then it rang.", raw)).toEqual(["Wait...", "Then it rang."])
  })

  it("ends a sentence at a closing quote or bracket only when a new one follows", () => {
    expect(splitTextToSentences('He said "Stop!" He left.', raw)).toEqual(['He said "Stop!"', "He left."])
    expect(splitTextToSentences('"Why?" she asked. "Because," he said.', raw)).toEqual(['"Why?" she asked.', '"Because," he said.'])
    expect(splitTextToSentences("He left (quickly.) Then slept.", raw)).toEqual(["He left (quickly.)", "Then slept."])
  })

  it("ends a sentence at ordinary words that are also on the abbreviation list", () => {
    expect(splitTextToSentences("It ended in May. It was fine. I said no. Then left.", raw)).toEqual([
      "It ended in May.",
      "It was fine.",
      "I said no.",
      "Then left.",
    ])
    expect(splitTextToSentences("See No. 5 and Fig. 3 there.", raw)).toEqual(["See No. 5 and Fig. 3 there."])
  })

  it("merges sentences shorter than minSize into the next one by default", () => {
    expect(splitTextToSentences("Yes. It was a very long and winding road.")).toEqual(["Yes. It was a very long and winding road."])
  })
})

describe("splitTextToSentences edge cases", () => {
  it("returns [] for non-string input", () => {
    expect(splitTextToSentences(null as unknown as string)).toEqual([])
    expect(splitTextToSentences(123 as unknown as string)).toEqual([])
  })

  it("keeps closing quotes and brackets with their sentence", () => {
    expect(splitTextToSentences('He said "Go!" Then (maybe) left. Done.', raw)).toEqual([
      'He said "Go!"',
      "Then (maybe) left.",
      "Done.",
    ])
  })

  it("treats an ellipsis character like three dots", () => {
    expect(splitTextToSentences("Done…  Really long.", raw)).toEqual(["Done...", "Really long."])
  })

  it("splits on newlines and on long separator rules", () => {
    expect(splitTextToSentences("Line one is here\nLine two is here\n\nLine three", raw)).toEqual([
      "Line one is here",
      "Line two is here",
      "Line three",
    ])
    expect(splitTextToSentences("A\n----\nB is here", raw)).toEqual(["A", "B is here"])
  })

  it("splits on block-level HTML tags unless disabled", () => {
    const html = "<p>First paragraph text here.</p><p>Second paragraph text here</p>"
    expect(splitTextToSentences(html, { minSize: 0 })).toEqual([
      "<p>First paragraph text here.</p>",
      "<p>Second paragraph text here</p>",
    ])
    expect(splitTextToSentences(html, { minSize: 0, splitOnHtmlTags: false })).toHaveLength(1)
  })

  it("merges sentences shorter than minSize into their neighbour", () => {
    expect(splitTextToSentences("Short. Tiny. A much longer sentence follows here.")).toEqual([
      "Short. Tiny. A much longer sentence follows here.",
    ])
  })

  it("breaks a sentence longer than maxSize into chunks no larger than the limit", () => {
    const parts = splitTextToSentences("word ".repeat(30), { minSize: 0, maxSize: 40 })
    expect(parts.length).toBeGreaterThan(1)
    for (const p of parts) expect(p.length).toBeLessThanOrEqual(40)
    expect(parts.join(" ")).toBe("word ".repeat(30).trim())
  })

  it("does not split on 'p.m.' mid-sentence and splits repeated punctuation", () => {
    expect(splitTextToSentences("He said it at 5 p.m. today. Then left.", raw)).toEqual([
      "He said it at 5 p.m. today.",
      "Then left.",
    ])
    expect(splitTextToSentences("Wait... what? Yes!! OK.", raw)).toEqual(["Wait... what?", "Yes!!", "OK."])
  })
})
