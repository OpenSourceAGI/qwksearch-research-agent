/**
 * @fileoverview Splitting text into words, sentences and paragraphs, and the
 * plain counts (words, characters, letters) the readability formulas use.
 *
 * Sentences come from {@link splitTextToSentences} (`text-to-sentences.ts`),
 * which does not end a sentence at titles and Latin abbreviations (`Dr.
 * Smith`, `e.g. this`, `U.S.`), initials (`J. R. R. Tolkien`), numbered
 * labels (`Fig. 3`), decimals, versions and URLs (`3.5`, `example.com`) or
 * ellipses followed by a lowercase word, and that ends one after a closing
 * quote (`"Stop!" He left.`). A blank line always ends a sentence.
 *
 * @module text
 */
import { splitTextToSentences } from "./text-to-sentences.js"


/** A word: letters or digits, with inner apostrophes or hyphens (`don't`, `well-balanced`). */
const WORD = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu
const HAS_WORD = /[\p{L}\p{N}]/u

const PARAGRAPH_BREAK = /\n[ \t]*\n\s*/

/** The words of `text`, in order. */
export function listWords(text: string): string[] {
  return text.match(WORD) ?? []
}

/**
 * Number of words in `text`, like textstat's `lexicon_count`.
 *
 * @param removePunctuation - true (default) counts only tokens with a letter
 *   or digit; false counts every whitespace-separated token, punctuation too.
 */
export function lexiconCount(text: string, removePunctuation = true): number {
  if (removePunctuation) return listWords(text).length
  return text.split(/\s+/).filter(Boolean).length
}

/** Number of characters, like textstat's `char_count` (whitespace ignored by default). */
export function charCount(text: string, ignoreSpaces = true): number {
  return ignoreSpaces ? text.replace(/\s/gu, "").length : text.length
}

/** Number of letters and digits (no whitespace or punctuation), like textstat's `letter_count`. */
export function letterCount(text: string): number {
  return text.match(/[\p{L}\p{N}]/gu)?.length ?? 0
}

/** The text's paragraphs: blocks separated by a blank line that contain a word. */
export function listParagraphs(text: string): string[] {
  return text
    .split(PARAGRAPH_BREAK)
    .map((block) => block.trim())
    .filter((block) => HAS_WORD.test(block))
}

/** Number of paragraphs (blank-line separated blocks with a word). */
export function paragraphCount(text: string): number {
  return listParagraphs(text).length
}

/**
 * The sentences of `text`. A blank line always ends a sentence, so headings
 * and list items on their own paragraph count as sentences of their own;
 * a single newline does not. Short sentences are kept as they are and long
 * ones are not cut (the size limits of {@link splitTextToSentences} are off).
 */
export function listSentences(text: string): string[] {
  const sentences: string[] = []
  for (const paragraph of listParagraphs(text)) {
    const flat = paragraph.replace(/\s*\n\s*/g, " ")
    const parts = splitTextToSentences(flat, { splitOnHtmlTags: false, minSize: 0, maxSize: Infinity })
    for (const part of parts) {
      const sentence = part.trim()
      if (HAS_WORD.test(sentence)) sentences.push(sentence)
    }
  }
  return sentences
}

/**
 * Number of sentences in `text`: 0 for text with no words, otherwise at
 * least 1. Handles abbreviations, initials, decimals and ellipses (see the
 * module doc).
 *
 * @example
 * sentenceCount("Dr. Smith measured 3.5 cm... then left. It rained.") // 2
 */
export function sentenceCount(text: string): number {
  return listSentences(text).length
}
