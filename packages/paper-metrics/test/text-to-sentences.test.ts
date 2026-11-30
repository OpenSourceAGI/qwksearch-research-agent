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
