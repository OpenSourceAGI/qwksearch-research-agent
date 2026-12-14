import { describe, expect, it } from "vitest";
import { appearsIn, clamp01, normalizeDate, parseCitationReply } from "../src/llm/parse-reply";

const year = new Date().getUTCFullYear();

describe("clamp01", () => {
  it.each([
    [0.5, 0.5], [-3, 0], [7, 1], ["0.25", 0.25], [NaN, 0], [Infinity, 0], [undefined, 0], [null, 0], ["abc", 0], [{}, 0],
  ])("%j -> %j", (input, out) => expect(clamp01(input)).toBe(out));
});

describe("normalizeDate", () => {
  it.each([
    ["2024", "2024"], ["2024-03", "2024-03"], ["2024-03-05", "2024-03-05"],
    ["2024-03-05T10:00:00Z", "2024-03-05"], ["2024-03-05 10:00", "2024-03-05"], ["  2024-03-05  ", "2024-03-05"],
    ["2024-02-29", "2024-02-29"],
  ])("accepts %j", (input, out) => expect(normalizeDate(input)).toBe(out));

  it.each([
    ["2023-02-29"], ["2024-13-01"], ["2024-00"], ["2024-04-31"], ["1399"], [String(year + 2)], ["March 5, 2024"],
    ["24-03-05"], [""], [null], [undefined], [20240305], ["n/a"], ["unknown"],
  ])("rejects %j", (input) => expect(normalizeDate(input)).toBeUndefined());

  it("accepts next year but not the one after", () => {
    expect(normalizeDate(String(year + 1))).toBe(String(year + 1));
    expect(normalizeDate(String(year + 2))).toBeUndefined();
  });
  it("accepts the lower bound 1400", () => {
    expect(normalizeDate("1400")).toBe("1400");
  });
});

describe("appearsIn", () => {
  it("ignores case, punctuation and spacing", () => {
    expect(appearsIn("O'Brien", "by Conan  O’Brien, staff")).toBe(true);
    expect(appearsIn("jean-paul", "Jean Paul Sartre")).toBe(true);
  });
  it("handles unicode letters", () => {
    expect(appearsIn("Müller", "Autor: Hans MÜLLER")).toBe(true);
    expect(appearsIn("李", "作者：李明")).toBe(true);
  });
  it("is false for empty or punctuation-only needles", () => {
    expect(appearsIn("", "abc")).toBe(false);
    expect(appearsIn(undefined, "abc")).toBe(false);
    expect(appearsIn("...", "abc")).toBe(false);
  });
  it("is false when absent", () => {
    expect(appearsIn("Smith", "by Jones")).toBe(false);
  });
});

const PAGE = "By Jane Q. Smith, Senior Editor at the Ledger. Dr. Smith holds a PhD in economics from Yale. Published 2024.";
const partial = {} as any;

const field = (value: unknown, confidence = 0.9, extra: object = {}) => ({ value, confidence, ...extra });
const goodReply = () => ({
  sourceType: "news-article",
  title: field("Rates rise again"),
  containerTitle: field("The Ledger"),
  publisher: field("Ledger Media"),
  publishedDate: field("2024-03-05"),
  doi: field("https://doi.org/10.1000/xyz"),
  volume: field("12"), issue: field("3"), pages: field("4-9"),
  authors: { confidence: 0.9, items: [{ name: "Jane Q. Smith", given: "Jane Q.", family: "Smith", confidence: 0.95 }] },
});
const ctx = { pageText: PAGE, url: "https://ledger.example/a", accessedDate: "2024-06-01" };

describe("parseCitationReply", () => {
  it("normalizes a well-formed reply with nothing to review", () => {
    const r = parseCitationReply(goodReply(), ctx, partial, 0.6);
    expect(r.citation).toMatchObject({
      sourceType: "news-article", title: "Rates rise again", publishedDate: "2024-03-05",
      doi: "10.1000/xyz", url: ctx.url, accessedDate: ctx.accessedDate,
    });
    expect(r.citation.authors[0]).toMatchObject({ name: "Jane Q. Smith", family: "Smith", isOrganization: false });
    expect(r.needsReview).toEqual([]);
  });

  it.each([null, undefined, "str", 42, [], {}])("survives a garbage reply %j", (reply) => {
    const r = parseCitationReply(reply, ctx, partial, 0.6);
    expect(r.citation.sourceType).toBe("webpage");
    expect(r.citation.authors).toEqual([]);
    const fields = r.needsReview.map((n) => n.field);
    expect(fields).toEqual(expect.arrayContaining(["authors", "title", "publishedDate"]));
  });

  it("falls back to webpage for an unknown sourceType", () => {
    const reply = { ...goodReply(), sourceType: "tweet-storm" };
    expect(parseCitationReply(reply, ctx, partial, 0.6).citation.sourceType).toBe("webpage");
  });

  it("strips markup, collapses whitespace and rejects placeholder strings", () => {
    const reply = { ...goodReply(), title: field("<b>Rates</b>   rise\n again"), publisher: field("N/A"), volume: field("Unknown") };
    const { citation } = parseCitationReply(reply, ctx, partial, 0.6);
    expect(citation.title).toBe("Rates rise again");
    expect(citation.publisher).toBeUndefined();
    expect(citation.volume).toBeUndefined();
  });

  it("caps title length at 300", () => {
    const reply = { ...goodReply(), title: field("x".repeat(1000)) };
    expect(parseCitationReply(reply, ctx, partial, 0.6).citation.title).toHaveLength(300);
  });

  it.each([["doi:10.1/abc"], ["DOI: 10.1/abc"], ["https://dx.doi.org/10.1/abc"], ["http://doi.org/10.1/abc"], ["10.1/abc"]])(
    "strips the DOI prefix from %j",
    (raw) => {
      const reply = { ...goodReply(), doi: field(raw) };
      expect(parseCitationReply(reply, ctx, partial, 0.6).citation.doi).toBe("10.1/abc");
    }
  );

  it("flags an invalid date with zero confidence", () => {
    const reply = { ...goodReply(), publishedDate: field("2023-02-30", 0.99) };
    const r = parseCitationReply(reply, ctx, partial, 0.6);
    expect(r.citation.publishedDate).toBeUndefined();
    expect(r.confidence.publishedDate).toBe(0);
    const item = r.needsReview.find((n) => n.field === "publishedDate")!;
    expect(item.reason).toContain("not a valid date");
    expect(item.confidence).toBe(0);
  });

  it("flags and floors an author the page never prints", () => {
    const reply = goodReply();
    reply.authors.items = [{ name: "Ghost Writer", given: "Ghost", family: "Writer", confidence: 0.99 }];
    const r = parseCitationReply(reply, ctx, partial, 0.6);
    expect(r.citation.authors[0].confidence).toBe(0.2);
    expect(r.confidence.authors).toBe(0.2);
    expect(r.needsReview.find((n) => n.field === "authors")!.reason).toContain("does not appear");
  });

  it("looks for an organization by full name, not family", () => {
    const reply = goodReply();
    reply.authors.items = [{ name: "Reuters Staff", isOrganization: true, given: "Reu", family: "ters", confidence: 0.9 } as any];
    const r = parseCitationReply(reply, { ...ctx, pageText: "Reuters Staff reported" }, partial, 0.6);
    const a = r.citation.authors[0];
    expect(a.isOrganization).toBe(true);
    expect(a.given).toBeUndefined();
    expect(a.family).toBeUndefined();
    expect(r.needsReview.find((n) => n.field === "authors")).toBeUndefined();
  });

  it("accepts an author whose name only appears in the URL", () => {
    const reply = goodReply();
    reply.authors.items = [{ name: "Pat Rivera", family: "Rivera", confidence: 0.9 } as any];
    const r = parseCitationReply(reply, { pageText: "no byline", url: "https://x.example/by/rivera/story" }, partial, 0.6);
    expect(r.needsReview.find((n) => n.field === "authors")).toBeUndefined();
  });

  it("builds the name from given + family and skips nameless authors", () => {
    const reply = goodReply();
    reply.authors.items = [{ given: "Jane", family: "Smith", confidence: 0.9 }, { confidence: 1 }, null, "str", 5] as any;
    const { citation } = parseCitationReply(reply, ctx, partial, 0.6);
    expect(citation.authors).toHaveLength(1);
    expect(citation.authors[0].name).toBe("Jane Smith");
  });

  it("caps authors at 25", () => {
    const reply = goodReply();
    reply.authors.items = Array.from({ length: 40 }, (_, i) => ({ name: `Smith${i}`, family: "Smith", confidence: 0.9 })) as any;
    expect(parseCitationReply(reply, ctx, partial, 0.6).citation.authors).toHaveLength(25);
  });

  it("overall author confidence is the minimum of list and each author", () => {
    const reply = goodReply();
    reply.authors.confidence = 0.8;
    reply.authors.items = [
      { name: "Jane Smith", family: "Smith", confidence: 0.95 },
      { name: "Jane Smith", family: "Smith", confidence: 0.5 },
    ] as any;
    expect(parseCitationReply(reply, ctx, partial, 0.1).confidence.authors).toBe(0.5);
  });

  describe("qualifications", () => {
    const withQ = (q: object) => {
      const reply = goodReply();
      (reply.authors.items[0] as any).qualifications = q;
      return reply;
    };
    it("keeps qualifications whose bio quote is on the page", () => {
      const r = parseCitationReply(withQ({ jobTitle: "Senior Editor", evidence: "Senior Editor at the Ledger" }), ctx, partial, 0.6);
      expect(r.citation.authors[0].qualifications?.jobTitle).toBe("Senior Editor");
      expect(r.needsReview).toEqual([]);
    });
    it("discards qualifications whose quote is not on the page", () => {
      const r = parseCitationReply(withQ({ jobTitle: "Nobel Laureate", evidence: "won the Nobel Prize" }), ctx, partial, 0.6);
      expect(r.citation.authors[0].qualifications).toBeUndefined();
      expect(r.needsReview.find((n) => n.field === "qualifications:Jane Q. Smith")!.confidence).toBe(0);
    });
    it("keeps but flags qualifications with no evidence", () => {
      const r = parseCitationReply(withQ({ jobTitle: "Editor" }), ctx, partial, 0.6);
      expect(r.citation.authors[0].qualifications?.jobTitle).toBe("Editor");
      expect(r.needsReview.find((n) => n.field.startsWith("qualifications:"))!.confidence).toBe(0.4);
    });
    it("drops an all-empty qualifications object", () => {
      const r = parseCitationReply(withQ({ jobTitle: "", credentials: [] }), ctx, partial, 0.6);
      expect(r.citation.authors[0].qualifications).toBeUndefined();
    });
    it("caps list fields at 12 entries", () => {
      const r = parseCitationReply(
        withQ({ expertise: Array.from({ length: 30 }, (_, i) => `topic ${i}`), evidence: "PhD in economics" }), ctx, partial, 0.6);
      expect(r.citation.authors[0].qualifications?.expertise).toHaveLength(12);
    });
  });

  describe("agreement with the regex pass", () => {
    it("marks identical values as agree and nudges confidence up (capped at 1)", () => {
      const r = parseCitationReply(
        { ...goodReply(), title: field("Rates Rise Again!", 0.95) }, ctx,
        { title: "rates rise again" } as any, 0.6);
      expect(r.agreement.title).toBe("agree");
      expect(r.confidence.title).toBe(1);
    });
    it("marks different values as replaced without a boost", () => {
      const r = parseCitationReply(goodReply(), ctx, { title: "Totally different", date: "1999" } as any, 0.6);
      expect(r.agreement.title).toBe("replaced");
      expect(r.agreement.publishedDate).toBe("replaced");
      expect(r.confidence.title).toBe(0.9);
    });
    it("compares authors by family name against author_cite then author", () => {
      expect(parseCitationReply(goodReply(), ctx, { author_cite: "Smith, J." } as any, 0.6).agreement.authors).toBe("agree");
      expect(parseCitationReply(goodReply(), ctx, { author: "Someone Else" } as any, 0.6).agreement.authors).toBe("replaced");
    });
    it("records nothing when the regex pass found nothing", () => {
      expect(parseCitationReply(goodReply(), ctx, {} as any, 0.6).agreement).toEqual({});
    });
  });

  describe("review flags", () => {
    it("flags present fields below the threshold, not absent optional ones", () => {
      const reply = { ...goodReply(), volume: field("12", 0.1), issue: field(undefined, 0) };
      const fields = parseCitationReply(reply, ctx, partial, 0.6).needsReview.map((n) => n.field);
      expect(fields).toContain("volume");
      expect(fields).not.toContain("issue");
    });
    it("honours the model's own needsReview note", () => {
      const reply = { ...goodReply(), title: field("T", 0.95, { needsReview: true, note: "two headlines" }) };
      const item = parseCitationReply(reply, ctx, partial, 0.6).needsReview.find((n) => n.field === "title")!;
      expect(item.reason).toBe("two headlines");
    });
    it("merges reasons for one field and keeps the lowest confidence", () => {
      const reply = goodReply();
      reply.authors.items = [{ name: "Ghost", family: "Ghost", confidence: 0.3 }] as any;
      (reply.authors as any).needsReview = true;
      const items = parseCitationReply(reply, ctx, partial, 0.6).needsReview.filter((n) => n.field === "authors");
      expect(items).toHaveLength(1);
      expect(items[0].reason.split("; ").length).toBeGreaterThan(1);
      expect(items[0].confidence).toBeLessThanOrEqual(0.2);
    });
    it("sorts review items by ascending confidence", () => {
      const r = parseCitationReply({}, ctx, partial, 0.6);
      const c = r.needsReview.map((n) => n.confidence);
      expect(c).toEqual([...c].sort((a, b) => a - b));
    });
    it("flags a qualified author whose match confidence is below threshold", () => {
      const reply = goodReply();
      reply.authors.items = [{ name: "Jane Smith", family: "Smith", confidence: 0.3, qualifications: { jobTitle: "Editor", evidence: "Senior Editor" } }] as any;
      const reasons = parseCitationReply(reply, ctx, partial, 0.6).needsReview.map((n) => n.reason);
      expect(reasons).toContain("the author match is uncertain");
    });
  });
});
