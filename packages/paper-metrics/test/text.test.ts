import { describe, expect, it } from "vitest"
import { listParagraphs, listSentences, paragraphCount, sentenceCount } from "../src/index"

describe("sentenceCount", () => {
  it.each([
    ["One. Two! Three?", 3],
    ["Studies, e.g. Smith et al. found a rise of 3.5 percent in scores across many schools. Teachers noted the change.", 2],
    ["Dr. Smith and Mrs. Jones met Prof. Lee at St. Mark's. They talked.", 2],
    ["J. R. R. Tolkien wrote it. Then he slept.", 2],
    ["See Fig. 3 and No. 5 on pp. 12-14. Then stop.", 2],
    ["Version 2.1.4 costs $3.50 at example.com today. It sold out.", 2],
    ["I waited... then it rang. Nothing else happened.", 2],
    ["I waited... Then it rang.", 2],
    ['"Why?" she asked. "Because," he said.', 2],
    ["It ended (finally). Next came more.", 2],
    ["Is this the end?! Yes.", 2],
    ["Word", 1],
    ["", 0],
    ["  ... !!! ", 0],
    ["Dr. Smith went to the U.S. in May. He met Mr. Jones.", 2],
    ["In 1999. Then 2000. Yes.", 3],
    ["Go. Then Bob left.", 2],
    ["Give it to us. Then go.", 2],
    ["Pi is 3.14 and v1.2.3 shipped. See example.com. Next.", 3],
    ["Wait\u2026 then it rang. Fin.", 2],
    ["Wait\u2026 Then it rang.", 2],
    ['He said "Stop!" He left.', 2],
    ['"Stop!" he said. "Go."', 2],
    ["He left (quickly.) Then slept.", 2],
    ["Smith et al. (2004) found it. Yes.", 2],
    ["Call 555-123-4567. Done.", 2],
    ["Is it 5 p.m. today? Yes.", 2],
  ])("%j has %i sentences", (text, expected) => {
    expect(sentenceCount(text)).toBe(expected)
  })

  it("ends a sentence at a blank line even without punctuation", () => {
    expect(listSentences("Introduction\n\nThe study began in May. It ended in June.")).toEqual([
      "Introduction",
      "The study began in May.",
      "It ended in June.",
    ])
  })

  it("keeps single newlines inside a sentence", () => {
    expect(sentenceCount("This sentence wraps\nonto a second line. Done.")).toBe(2)
  })
})

describe("listSentences", () => {
  it("returns the sentences with abbreviations, decimals, ellipses and quotes intact", () => {
    expect(
      listSentences('Dr. Smith measured 3.5 cm... then left. "Why?" she asked. "Stop!" He ran.'),
    ).toEqual(["Dr. Smith measured 3.5 cm... then left.", '"Why?" she asked.', '"Stop!"', "He ran."])
  })

  it("keeps short sentences and does not cut long ones", () => {
    const long = `${"word ".repeat(200).trim()}.`
    expect(listSentences(`Yes. Fine. ${long}`)).toEqual(["Yes.", "Fine.", long])
  })
})

describe("paragraphs", () => {
  it("splits on blank lines and skips empty blocks", () => {
    expect(paragraphCount("One.\n\n  \n\nTwo.\n \nThree.\n\n---")).toBe(3)
    expect(listParagraphs("a\nb\n\nc")).toEqual(["a\nb", "c"])
    expect(paragraphCount("")).toBe(0)
  })
})
