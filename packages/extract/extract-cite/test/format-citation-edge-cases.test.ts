import { describe, expect, it } from "vitest";
import {
  bibtexKey, formatAPA, formatBibTeX, formatChicago, formatCitation, formatCitations, formatHarvard,
  formatIEEE, formatMLA, parseDateParts,
} from "../src/llm/format-citation";
import { CITATION_STYLES, type CitationAuthor, type CitationData } from "../src/llm/types";

const person = (given: string, family: string, extra: Partial<CitationAuthor> = {}): CitationAuthor => ({
  name: `${given} ${family}`, given, family, isOrganization: false, confidence: 1, ...extra,
});
const org = (name: string): CitationAuthor => ({ name, isOrganization: true, confidence: 1 });
const cite = (extra: Partial<CitationData> = {}): CitationData => ({
  sourceType: "webpage", authors: [person("Jane", "Smith")], title: "Rates rise again",
  containerTitle: "The Ledger", publishedDate: "2024-03-05", url: "https://ledger.example/a/", ...extra,
});
const strip = (s: string) => s.replace(/[-]/g, "");

describe("parseDateParts", () => {
  it.each([
    ["2024-03-05", { y: 2024, m: 3, d: 5 }],
    ["2024-03", { y: 2024, m: 3, d: undefined }],
    ["2024", { y: 2024, m: undefined, d: undefined }],
    ["2024-03-05T10:00:00Z", { y: 2024, m: 3, d: 5 }],
  ])("%s", (iso, parts) => expect(parseDateParts(iso)).toEqual(parts));
  it.each([undefined, "", "n.d.", "March 2024", "24-03"])("gives {} for %j", (iso) =>
    expect(parseDateParts(iso as any)).toEqual({}));
});

describe("APA", () => {
  it("formats a webpage with an author, date and URL", () => {
    expect(strip(formatAPA(cite()))).toBe("Smith, J. (2024, March 5). Rates rise again. The Ledger. https://ledger.example/a/");
  });
  it("joins two and many authors with an ampersand and serial comma", () => {
    const two = formatAPA(cite({ authors: [person("Jane", "Smith"), person("Bob", "Lee")] }));
    expect(two).toContain("Smith, J., & Lee, B.");
    const three = formatAPA(cite({ authors: [person("A", "One"), person("B", "Two"), person("C", "Three")] }));
    expect(three).toContain("One, A., Two, B., & Three, C.");
  });
  it("elides after 19 authors when there are more than 20", () => {
    const authors = Array.from({ length: 22 }, (_, i) => person("A", `Fam${i}`));
    const out = formatAPA(cite({ authors }));
    expect(out).toContain("Fam18, A., . . . Fam21, A.");
    expect(out).not.toContain("Fam19");
  });
  it("keeps exactly 20 authors in full", () => {
    const authors = Array.from({ length: 20 }, (_, i) => person("A", `Fam${i}`));
    expect(formatAPA(cite({ authors }))).not.toContain(". . .");
  });
  it("leads with the title when there is no author", () => {
    const out = strip(formatAPA(cite({ authors: [] })));
    expect(out.startsWith("Rates rise again. (2024, March 5).")).toBe(true);
  });
  it("uses n.d. for a missing or unparseable date", () => {
    expect(formatAPA(cite({ publishedDate: undefined }))).toContain("(n.d.)");
    expect(formatAPA(cite({ publishedDate: "garbage" }))).toContain("(n.d.)");
  });
  it("adds a Retrieved line only for undated pages with a full access date", () => {
    const undated = cite({ publishedDate: undefined, accessedDate: "2024-06-01" });
    expect(formatAPA(undated)).toContain("Retrieved June 1, 2024, from https://ledger.example/a/");
    expect(formatAPA(cite({ accessedDate: "2024-06-01" }))).not.toContain("Retrieved");
    expect(formatAPA({ ...undated, accessedDate: "2024-06" })).not.toContain("Retrieved");
  });
  it("prefers the DOI link over the URL", () => {
    const out = formatAPA(cite({ doi: "10.1000/xyz" }));
    expect(out).toContain("https://doi.org/10.1000/xyz");
    expect(out).not.toContain("ledger.example");
  });
  it("formats a journal article with year only, volume(issue) and pages", () => {
    const out = strip(formatAPA(cite({
      sourceType: "journal-article", containerTitle: "Journal of Rates", volume: "12", issue: "3", pages: "4-9", doi: "10.1/a",
    })));
    expect(out).toBe("Smith, J. (2024). Rates rise again. Journal of Rates, 12(3), 4-9. https://doi.org/10.1/a");
  });
  it("italicizes the container for news and the title for plain pages", () => {
    const news = formatAPA(cite({ sourceType: "news-article" }));
    expect(news).toMatch(/Rates rise again\. .*The Ledger.*\./);
    const page = formatCitation(cite(), "apa");
    expect(page.html).toContain("<i>Rates rise again</i>");
    expect(page.text).not.toMatch(/[-]/);
  });
  it("tags videos and omits a container that duplicates the sole author", () => {
    const video = strip(formatAPA(cite({ sourceType: "video" })));
    expect(video).toContain("Rates rise again [Video]");
    const self = strip(formatAPA(cite({ authors: [org("The Ledger")], containerTitle: "the ledger", url: undefined })));
    expect(self.match(/Ledger/gi)).toHaveLength(1);
  });
  it("does not double a trailing period or question mark in the title", () => {
    expect(strip(formatAPA(cite({ title: "Why now?" })))).toContain("Why now? The Ledger.");
  });
  it("falls back to 'Untitled'", () => {
    expect(formatAPA(cite({ title: undefined }))).toContain("Untitled");
  });
  it("keeps organization names whole and handles hyphenated given names", () => {
    expect(formatAPA(cite({ authors: [org("World Health Organization")] }))).toMatch(/^World Health Organization\./);
    expect(formatAPA(cite({ authors: [person("Jean-Paul", "Sartre")] }))).toContain("Sartre, J.-P.");
  });
  it("derives given/family from a bare full name and tolerates single names", () => {
    const bare: CitationAuthor = { name: "Mary Ann Evans", isOrganization: false, confidence: 1 };
    expect(formatAPA(cite({ authors: [bare] }))).toContain("Evans, M. A.");
    const mono: CitationAuthor = { name: "Plato", isOrganization: false, confidence: 1 };
    expect(formatAPA(cite({ authors: [mono] }))).toMatch(/^Plato\./);
  });
  it("places a suffix after the initials", () => {
    expect(formatAPA(cite({ authors: [person("Martin", "King", { suffix: "Jr." })] }))).toContain("King, M., Jr.");
  });
});

describe("MLA", () => {
  it("formats a webpage", () => {
    expect(strip(formatMLA(cite()))).toBe("Smith, Jane. Rates rise again. The Ledger, 5 Mar. 2024, ledger.example/a.");
  });
  it("uses 'and' for two authors and 'et al' for three or more", () => {
    expect(formatMLA(cite({ authors: [person("Jane", "Smith"), person("Bob", "Lee")] }))).toContain("Smith, Jane, and Bob Lee.");
    expect(formatMLA(cite({ authors: [person("A", "One"), person("B", "Two"), person("C", "Three")] }))).toContain("One, A, et al.");
  });
  it("quotes titles of articles and omits an empty author", () => {
    const out = formatMLA(cite({ sourceType: "news-article", authors: [] }));
    expect(out.startsWith("“Rates rise again.”")).toBe(true);
  });
  it("formats a journal with vol., no. and pp.", () => {
    const out = strip(formatMLA(cite({ sourceType: "journal-article", containerTitle: "Journal of Rates", volume: "12", issue: "3", pages: "4-9", doi: "10.1/a" })));
    expect(out).toContain("Journal of Rates, vol. 12, no. 3, 5 Mar. 2024, pp. 4-9, https://doi.org/10.1/a.");
  });
  it("drops a site that is its own organization author", () => {
    const out = strip(formatMLA(cite({ authors: [org("The Ledger")] })));
    expect(out.startsWith("Rates rise again.")).toBe(true);
  });
  it("handles year-only and missing dates", () => {
    expect(formatMLA(cite({ publishedDate: "2024" }))).toContain(", 2024,");
    expect(formatMLA(cite({ publishedDate: undefined }))).not.toMatch(/\d{4},/);
  });
});

describe("Chicago", () => {
  it("formats a webpage", () => {
    expect(strip(formatChicago(cite()))).toBe("Smith, Jane. “Rates rise again.” The Ledger. March 5, 2024. https://ledger.example/a/.");
  });
  it("adds Accessed only when undated", () => {
    expect(formatChicago(cite({ publishedDate: undefined }), "2024-06-01")).toContain("Accessed June 1, 2024.");
    expect(formatChicago(cite(), "2024-06-01")).not.toContain("Accessed");
  });
  it("lists two authors with 'and' and truncates over ten", () => {
    expect(formatChicago(cite({ authors: [person("Jane", "Smith"), person("Bob", "Lee")] }))).toContain("Smith, Jane, and Bob Lee.");
    const many = Array.from({ length: 11 }, (_, i) => person("A", `F${i}`));
    const out = formatChicago(cite({ authors: many }));
    expect(out).toContain("et al");
    expect(out).not.toContain("F7");
  });
  it("formats a journal with volume, issue, year and pages", () => {
    const out = strip(formatChicago(cite({ sourceType: "journal-article", containerTitle: "J Rates", volume: "12", issue: "3", pages: "4-9" })));
    expect(out).toContain("J Rates 12, no. 3 (2024): 4-9");
  });
  it("formats other sources (books) with an italic title and publisher", () => {
    const out = formatCitation(cite({ sourceType: "book", publisher: "Penguin" }), "chicago");
    expect(out.html).toContain("<i>Rates rise again</i>.");
    expect(out.text).toContain("Penguin.");
  });
});

describe("Harvard", () => {
  it("formats a webpage", () => {
    expect(strip(formatHarvard(cite(), "2024-06-01"))).toBe(
      "Smith, J. (2024) Rates rise again. Available at: https://ledger.example/a/ (Accessed: 1 June 2024).");
  });
  it("says (no date) and et al. for four or more authors", () => {
    expect(formatHarvard(cite({ publishedDate: undefined }))).toContain("(no date)");
    const four = Array.from({ length: 4 }, (_, i) => person("A", `F${i}`));
    expect(formatHarvard(cite({ authors: four }))).toMatch(/^F0, A\. et al\./);
  });
  it("uses single quotes for articles and skips the access note for DOI journals", () => {
    const out = formatHarvard(cite({ sourceType: "journal-article", doi: "10.1/a" }), "2024-06-01");
    expect(out).toContain("‘Rates rise again’,");
    expect(out).not.toContain("Accessed");
  });
});

describe("IEEE", () => {
  it("formats a webpage", () => {
    expect(strip(formatIEEE(cite(), "2024-06-01"))).toBe(
      "J. Smith, “Rates rise again,” The Ledger, Mar. 5, 2024. [Online]. Available: https://ledger.example/a/ (accessed Jun. 1, 2024).");
  });
  it("uses et al. for more than six authors", () => {
    const seven = Array.from({ length: 7 }, (_, i) => person("A", `F${i}`));
    expect(formatIEEE(cite({ authors: seven }))).toMatch(/^A\. F0 et al\.,/);
  });
  it("shows n.d for an undated source and never leaves ',.'", () => {
    const out = formatIEEE(cite({ publishedDate: undefined, containerTitle: undefined }));
    expect(out).toContain("n.d");
    expect(out).not.toMatch(/,\s*\./);
  });
  it("formats a journal with vol/no/pp and DOI", () => {
    const out = strip(formatIEEE(cite({ sourceType: "journal-article", containerTitle: "J Rates", volume: "12", issue: "3", pages: "4-9", doi: "10.1/a" })));
    expect(out).toContain("J Rates, vol. 12, no. 3, pp. 4-9, Mar. 5, 2024, doi: 10.1/a.");
  });
});

describe("BibTeX", () => {
  it("builds a key from family name, year and first long title word", () => {
    expect(bibtexKey(cite())).toBe("smith2024rates");
    expect(bibtexKey(cite({ authors: [], title: undefined, publishedDate: undefined }))).toBe("anon");
    expect(bibtexKey(cite({ authors: [person("A", "Müller")] }))).toBe("muller2024rates");
  });
  it("picks the entry type from the source type", () => {
    expect(formatBibTeX(cite({ sourceType: "journal-article" }))).toMatch(/^@article\{/);
    expect(formatBibTeX(cite({ sourceType: "news-article" }))).toMatch(/^@article\{/);
    expect(formatBibTeX(cite({ sourceType: "book" }))).toMatch(/^@book\{/);
    expect(formatBibTeX(cite({ sourceType: "report" }))).toMatch(/^@techreport\{/);
    expect(formatBibTeX(cite())).toMatch(/^@misc\{/);
  });
  it("escapes LaTeX specials and converts page ranges to --", () => {
    const out = formatBibTeX(cite({ title: "R&D: 50% of $ #1_a {b}", pages: "4–9" }));
    expect(out).toContain("R\\&D: 50\\% of \\$ \\#1\\_a \\{b\\}");
    expect(out).toContain("pages = {4--9}");
  });
  it("writes month as a bare macro and omits empty fields", () => {
    const out = formatBibTeX(cite({ publishedDate: "2024-03-05" }));
    expect(out).toContain("month = mar");
    expect(out).toContain("day = {5}");
    expect(out).not.toContain("doi");
    expect(out).not.toContain("volume");
  });
  it("braces organization authors and joins with 'and'", () => {
    const out = formatBibTeX(cite({ authors: [org("A & B"), person("Jane", "Smith")] }));
    expect(out).toContain("author = {{A \\& B} and Smith, Jane}");
  });
  it("includes the access date when given", () => {
    expect(formatBibTeX(cite(), "2024-06-01")).toContain("urldate = {2024-06-01}");
  });
});

describe("formatCitation / formatCitations", () => {
  it("escapes HTML in text for every style", () => {
    const c = cite({ title: "<script>alert(1)</script> & \"q\"", authors: [person("A", "<b>X</b>")] });
    for (const style of CITATION_STYLES) {
      const { html } = formatCitation(c, style);
      expect(html).not.toContain("<script>");
      expect(html).not.toContain("<b>");
    }
  });
  it("keeps italic tags but leaves no private-use markers behind", () => {
    for (const style of CITATION_STYLES) {
      const { text, html } = formatCitation(cite({ sourceType: "book" }), style);
      expect(text).not.toMatch(/[-]/);
      expect(html).not.toMatch(/[-]/);
    }
  });
  it("bibtex html uses <br> for line breaks, and text keeps newlines", () => {
    const out = formatCitation(cite(), "bibtex");
    expect(out.text).toContain("\n");
    expect(out.html).toContain("<br>");
  });
  it("returns every style by default and only the requested ones otherwise", () => {
    expect(Object.keys(formatCitations(cite())).sort()).toEqual([...CITATION_STYLES].sort());
    expect(Object.keys(formatCitations(cite(), ["apa", "mla"]))).toEqual(["apa", "mla"]);
    expect(formatCitations(cite(), [])).toEqual({});
  });
  it("never throws on a nearly empty citation", () => {
    const bare: CitationData = { sourceType: "webpage", authors: [] };
    for (const style of CITATION_STYLES) expect(() => formatCitation(bare, style)).not.toThrow();
  });
  it("uses the citation's accessedDate for styles that print it", () => {
    const c = cite({ publishedDate: undefined, accessedDate: "2024-06-01" });
    expect(formatCitation(c, "chicago").text).toContain("Accessed June 1, 2024");
    expect(formatCitation(c, "harvard").text).toContain("Accessed: 1 June 2024");
    expect(formatCitation(c, "ieee").text).toContain("accessed Jun. 1, 2024");
  });
});
