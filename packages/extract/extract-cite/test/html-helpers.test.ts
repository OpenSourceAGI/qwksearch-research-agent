import { describe, expect, it } from "vitest";
import { parseHTML } from "linkedom";
import { convertURLToDomain, isURLValid } from "../src/html-to-cite/url-to-domain";
import { extractSource } from "../src/html-to-cite/extract-source";
import { extractTitle } from "../src/html-to-cite/extract-title";
import { extractCiteFromMetadata } from "../src/html-to-cite/metadata-to-cite";

const doc = (html: string) => parseHTML(html).document as any;

describe("convertURLToDomain", () => {
  // Characterization tests: the regex keeps up to two labels left of the TLD
  // and its TLD list also matches inside words ("wiki" in wikipedia, "me" in
  // nytimes), so some results are lossy. These pin today's behaviour so a
  // change to it is deliberate (domain-rank pins the same quirks).
  it.each([
    ["example.com", "example"],
    ["mail.example.org", "mail.example"],
    ["a.b.example.org", "b.example"],
    ["news.bbc.co.uk", "news.bbc"],
    ["en.wikipedia.org", "en"],
    ["www.nytimes.com", "www.nyt"],
  ])("%s -> %s", (host, expected) => {
    expect(convertURLToDomain(host)).toBe(expected);
  });

  it("does not throw on empty or single-label input", () => {
    expect(() => convertURLToDomain("")).not.toThrow();
    expect(() => convertURLToDomain("localhost")).not.toThrow();
  });
});

describe("isURLValid", () => {
  it.each(["example.com", "http://example.com", "https://sub.example.org/path/to/page", "https://example.com/"])(
    "accepts %s",
    (u) => expect(isURLValid(u)).toBe(true)
  );
  it.each(["", "not a url", "http://", "https://localhost", "ftp://example.com", "example"])("rejects %j", (u) =>
    expect(isURLValid(u)).toBe(false)
  );
});

describe("extractSource", () => {
  it("reads og:site_name from meta", () => {
    const d = doc(`<html><head><meta property="og:site_name" content="The Ledger"></head><body></body></html>`);
    expect(extractSource(d)).toBe("The Ledger");
  });
  it("returns undefined when nothing marks the source", () => {
    expect(extractSource(doc(`<html><head></head><body><p>x</p></body></html>`))).toBeUndefined();
  });
  it("uses the last og:site_name when repeated", () => {
    const d = doc(`<html><head><meta property="og:site_name" content="A"><meta property="og:site_name" content="B"></head></html>`);
    expect(extractSource(d)).toBe("B");
  });
  it("ignores meta tags with other properties", () => {
    const d = doc(`<html><head><meta property="og:title" content="Nope"></head></html>`);
    expect(extractSource(d)).toBeUndefined();
  });
});

describe("extractTitle", () => {
  it("prefers meta tags over headings", () => {
    const d = doc(`<html><head><meta property="og:title" content="Meta Title Wins"></head><body><h1>Heading</h1></body></html>`);
    expect(extractTitle(d)).toBe("Meta Title Wins");
  });
  it("falls back to selectors then <title>", () => {
    expect(extractTitle(doc(`<html><head><title>Doc Title</title></head><body><h1>The H1 Heading</h1></body></html>`))).toBe("The H1 Heading");
    expect(extractTitle(doc(`<html><head><title>Only Title</title></head><body></body></html>`))).toBe("Only Title");
  });
  it("drops the site name from a split title (longest part wins)", () => {
    const d = doc(`<html><head><title>Central bank raises rates again | Example News</title></head></html>`);
    expect(extractTitle(d)).toBe("Central bank raises rates again");
  });
  it("keeps the full title when every part is short", () => {
    const d = doc(`<html><head><title>Hi | Bob</title></head></html>`);
    expect(extractTitle(d)).toBe("Hi | Bob");
  });
  it("truncates to 150 chars and collapses whitespace", () => {
    const d = doc(`<html><head><title>${"word   ".repeat(60)}</title></head></html>`);
    const t = extractTitle(d);
    expect(t.length).toBeLessThanOrEqual(150);
    expect(t).not.toMatch(/\s{2,}/);
  });
  it("strips tags from meta content", () => {
    const d = doc(`<html><head><meta name="title" content="Hello &lt;b&gt;World&lt;/b&gt; today"></head></html>`);
    expect(extractTitle(d)).toBe("Hello World today");
  });
  it("returns an empty string for a page with no title at all", () => {
    expect(extractTitle(doc(`<html><body><p>x</p></body></html>`))).toBe("");
  });
});

describe("extractCiteFromMetadata", () => {
  it("returns null without a document", () => {
    expect(extractCiteFromMetadata(null as any)).toBeNull();
  });
  it("maps common meta tags to cite fields", () => {
    const d = doc(`<html><head>
      <meta name="author" content="Ada Lovelace">
      <meta property="og:title" content="Notes on the Engine">
      <meta property="article:published_time" content="2024-03-05T10:00:00Z">
      <meta property="og:site_name" content="Analytical Review">
    </head></html>`);
    expect(extractCiteFromMetadata(d)).toEqual({
      author: "Ada Lovelace",
      title: "Notes on the Engine",
      date: "2024-03-05T10:00:00Z",
      source: "Analytical Review",
    });
  });
  it("reads itemprop and is case-insensitive on the name", () => {
    const d = doc(`<html><head><meta itemprop="datePublished" content="2020-01-02"><meta name="AUTHOR" content="Zed"></head></html>`);
    const r = extractCiteFromMetadata(d);
    expect(r.date).toBe("2020-01-02");
    expect(r.author).toBe("Zed");
  });
  it("skips tags with empty or missing content", () => {
    const d = doc(`<html><head><meta name="author" content=""><meta name="date"></head></html>`);
    expect(extractCiteFromMetadata(d)).toEqual({});
  });
  it("lets later tags override earlier ones", () => {
    const d = doc(`<html><head><meta name="author" content="First"><meta name="creator" content="Second"></head></html>`);
    expect(extractCiteFromMetadata(d).author).toBe("Second");
  });
  it("returns an empty object when there are no metas", () => {
    expect(extractCiteFromMetadata(doc(`<html><body></body></html>`))).toEqual({});
  });
});
