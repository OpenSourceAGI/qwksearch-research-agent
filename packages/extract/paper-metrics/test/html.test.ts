import { describe, expect, it } from "vitest"
import { getHtmlMetrics, htmlToText } from "../src/html"

describe("htmlToText", () => {
  it("returns an empty string for empty or tag-only input", () => {
    expect(htmlToText("")).toBe("")
    expect(htmlToText("<div></div>")).toBe("")
    expect(htmlToText("   \n\t ")).toBe("")
  })

  it("passes plain text through", () => {
    expect(htmlToText("Just text.")).toBe("Just text.")
  })

  it("puts each block element in its own paragraph", () => {
    expect(htmlToText("<h1>Title</h1><p>One.</p><p>Two.</p>")).toBe("Title\n\nOne.\n\nTwo.")
    expect(htmlToText("<ul><li>a</li><li>b</li></ul>")).toBe("a\n\nb")
  })

  it("keeps inline elements inside the same paragraph", () => {
    expect(htmlToText("<p>Some <b>bold</b> and <a href='x'>linked</a> text.</p>")).toBe("Some bold and linked text.")
  })

  it("turns <br> into a single newline", () => {
    expect(htmlToText("a<br>b<br/>c<BR />d")).toBe("a\nb\nc\nd")
  })

  it.each(["script", "style", "noscript", "template", "svg", "head", "iframe", "button"])("drops <%s> content", (tag) => {
    expect(htmlToText(`<p>Keep</p><${tag}>secret stuff</${tag}><p>this</p>`)).toBe("Keep\n\nthis")
  })

  it("drops a script whose body contains tags and angle brackets", () => {
    expect(htmlToText("<p>a</p><script>if (1 < 2) { x = '<p>no</p>' }</script><p>b</p>")).toBe("a\n\nb")
  })

  it("drops HTML comments, including multi-line ones", () => {
    expect(htmlToText("a<!-- hidden\nmore --> b")).toBe("a b")
  })

  it("matches tag names case-insensitively", () => {
    expect(htmlToText("<P>One</P><SCRIPT>x</SCRIPT><P>Two</P>")).toBe("One\n\nTwo")
  })

  it("does not treat tags that merely start with a block name as blocks", () => {
    expect(htmlToText("a<pre-x>b</pre-x>c")).toBe("abc")
  })

  describe("entities", () => {
    it("decodes named, decimal and hex entities", () => {
      expect(htmlToText("&amp; &lt; &gt; &quot; &apos;")).toBe(`& < > " '`)
      expect(htmlToText("&#65;&#x42;&#X43;")).toBe("ABC")
      expect(htmlToText("&mdash;&hellip;&rsquo;")).toBe("—…’")
    })

    it("turns &nbsp; into a normal space", () => {
      expect(htmlToText("a&nbsp;&nbsp;b")).toBe("a b")
    })

    it("is case-insensitive for names", () => {
      expect(htmlToText("&AMP;")).toBe("&")
    })

    it("leaves unknown or invalid entities untouched", () => {
      expect(htmlToText("&bogus; &#0; &#1114112; &#xZZ;")).toBe("&bogus; &#0; &#1114112; &#xZZ;")
    })

    it("does not double-decode", () => {
      expect(htmlToText("&amp;lt;")).toBe("&lt;")
    })

    it("decodes astral code points", () => {
      expect(htmlToText("&#x1F600;")).toBe("\u{1F600}")
    })
  })

  describe("whitespace", () => {
    it("collapses runs of spaces and tabs", () => {
      expect(htmlToText("a  \t  b")).toBe("a b")
    })

    it("collapses three or more newlines to one blank line", () => {
      expect(htmlToText("<p>a</p><p></p><p></p><p>b</p>")).toBe("a\n\nb")
    })

    it("trims spaces around newlines", () => {
      expect(htmlToText("a  <br>  b")).toBe("a\nb")
    })
  })

  it("survives unclosed and malformed markup", () => {
    expect(htmlToText("<p>open <b>bold")).toBe("open bold")
    expect(htmlToText("1 &lt; 2 and 3 &gt; 2")).toBe("1 < 2 and 3 > 2")
  })
})

describe("getHtmlMetrics", () => {
  it("scores the text, not the markup", () => {
    const plain = getHtmlMetrics("<p>The cat sat on the mat.</p><p>The dog ran in the sun.</p>")
    expect(plain.words).toBeGreaterThan(0)
    const noisy = getHtmlMetrics(
      "<style>.a{color:red}</style><p>The cat sat on the mat.</p><script>var x = 'many many words here';</script><p>The dog ran in the sun.</p>",
    )
    expect(noisy).toEqual(plain)
  })

  it("handles empty html", () => {
    expect(getHtmlMetrics("").words).toBe(0)
  })
})
