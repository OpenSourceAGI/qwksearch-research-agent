/**
 * @fileoverview Unit tests for page preparation and HTML fetching.
 */
import { describe, expect, it, vi } from 'vitest';
import { clipText, fetchPageHTML, preparePage } from '../src/llm/page-text';

describe('clipText', () => {
  it('returns short text whole, including at the exact limit', () => {
    expect(clipText('abc', 10)).toBe('abc');
    expect(clipText('abcde', 5)).toBe('abcde');
  });
  it('keeps 3/4 head and 1/4 tail with a marker', () => {
    const text = 'a'.repeat(50) + 'b'.repeat(50);
    const out = clipText(text, 40);
    const [head, tail] = out.split('\n[…]\n');
    expect(head).toBe('a'.repeat(30));
    expect(tail).toBe('b'.repeat(10));
  });
  it('handles tiny limits without throwing', () => {
    expect(() => clipText('abcdefghij', 1)).not.toThrow();
    expect(clipText('', 0)).toBe('');
  });
});

describe('preparePage', () => {
  const html = `<html><head>
    <title> My   Page </title>
    <meta name="author" content="Jane  Doe">
    <meta property="og:title" content="OG Title">
    <meta itemprop="datePublished" content="2020-01-01">
    <meta name="viewport" content="width=device-width">
    <meta name="keywords" content="x">
    <meta name="description">
    <script type="application/ld+json">{ "@type": "Article",
      "author": "Jane" }</script>
    <script>var secret = 1;</script>
    <style>.a{color:red}</style>
    </head><body><h1>Hello</h1><p>World   text</p>
    <noscript>no script</noscript><svg><text>svgtext</text></svg></body></html>`;

  it('extracts the title, text, citation meta and JSON-LD', () => {
    const out = preparePage(html);
    expect(out.pageTitle).toBe('My Page');
    expect(out.text).toContain('World text');
    expect(out.text).toContain('Hello');
    expect(out.meta).toContain('author: Jane Doe');
    expect(out.meta).toContain('og:title: OG Title');
    expect(out.jsonLd).toBe('{ "@type": "Article", "author": "Jane" }');
  });

  it('drops scripts, styles, noscript, svg and irrelevant meta', () => {
    const out = preparePage(html);
    expect(out.text).not.toMatch(/secret|color:red|no script|svgtext/);
    expect(out.meta).not.toContain('viewport');
    expect(out.meta).not.toContain('keywords');
    expect(out.meta).not.toContain('description');
  });

  it('uses provided text instead of the DOM text', () => {
    const out = preparePage(html, { text: '  override   text ' });
    expect(out.text).toBe('override text');
  });

  it('treats an empty provided text as provided', () => {
    expect(preparePage(html, { text: '' }).text).toBe('');
  });

  it('clips to maxChars', () => {
    const out = preparePage('<body>' + 'word '.repeat(1000) + '</body>', { maxChars: 100 });
    expect(out.text.length).toBeLessThanOrEqual(120);
    expect(out.text).toContain('[…]');
  });

  it('limits meta lines to 60 and values to 300 chars', () => {
    const metas = Array.from({ length: 80 }, (_, i) => `<meta name="citation_${i}" content="${'v'.repeat(500)}">`).join('');
    const out = preparePage(`<head>${metas}</head>`);
    const lines = out.meta.split('\n');
    expect(lines).toHaveLength(60);
    expect(lines[0].length).toBe('citation_0: '.length + 300);
  });

  it('caps JSON-LD at 4000 characters', () => {
    const big = `<script type="application/ld+json">${'x'.repeat(9000)}</script>`;
    expect(preparePage(big).jsonLd).toHaveLength(4000);
  });

  it('joins multiple JSON-LD blocks and skips empty ones', () => {
    const out = preparePage(
      '<script type="application/ld+json">{"a":1}</script><script type="application/ld+json"> </script><script type="application/ld+json">{"b":2}</script>'
    );
    expect(out.jsonLd).toBe('{"a":1}\n{"b":2}');
  });

  it('copes with empty and malformed input', () => {
    for (const input of ['', '<<<>>>', '<div><p>unclosed']) {
      const out = preparePage(input);
      expect(out).toMatchObject({ meta: '', jsonLd: '', pageTitle: '' });
      expect(typeof out.text).toBe('string');
    }
    expect(preparePage('<div><p>unclosed').text).toContain('unclosed');
  });
});

describe('fetchPageHTML', () => {
  const ok = (body: string, type = 'text/html; charset=utf-8', status = 200) =>
    vi.fn(async () => new Response(body, { status, headers: { 'content-type': type } })) as any;

  it('rejects invalid and non-http URLs without fetching', async () => {
    const f = ok('x');
    await expect(fetchPageHTML('not a url', f)).rejects.toThrow('not a valid URL');
    await expect(fetchPageHTML('ftp://example.com/a', f)).rejects.toThrow('Only http(s)');
    await expect(fetchPageHTML('file:///etc/passwd', f)).rejects.toThrow('Only http(s)');
    await expect(fetchPageHTML('javascript:alert(1)', f)).rejects.toThrow('Only http(s)');
    expect(f).not.toHaveBeenCalled();
  });

  it('returns the body of a successful html response', async () => {
    const f = ok('<p>hi</p>');
    await expect(fetchPageHTML('https://example.com/a', f)).resolves.toBe('<p>hi</p>');
    const [url, init] = f.mock.calls[0];
    expect(url).toBe('https://example.com/a');
    expect(init.redirect).toBe('follow');
    expect(init.headers['User-Agent']).toContain('extract-cite');
  });

  it('accepts xml, text/* and missing content types', async () => {
    await expect(fetchPageHTML('https://e.com', ok('a', 'application/xhtml+xml'))).resolves.toBe('a');
    await expect(fetchPageHTML('https://e.com', ok('b', 'text/plain'))).resolves.toBe('b');
    await expect(fetchPageHTML('https://e.com', ok('c', ''))).resolves.toBe('c');
  });

  it('rejects non-page content types', async () => {
    await expect(fetchPageHTML('https://e.com/a.pdf', ok('x', 'application/pdf'))).rejects.toThrow('application/pdf');
    await expect(fetchPageHTML('https://e.com/a.png', ok('x', 'image/png'))).rejects.toThrow('not a webpage');
  });

  it('reports HTTP errors with the status', async () => {
    await expect(fetchPageHTML('https://e.com', ok('no', 'text/html', 404))).rejects.toThrow('HTTP 404');
    await expect(fetchPageHTML('https://e.com', ok('no', 'text/html', 503))).rejects.toThrow('HTTP 503');
  });

  it('aborts after the timeout', async () => {
    const f = vi.fn((_u: string, init: RequestInit) =>
      new Promise((_res, rej) => init.signal!.addEventListener('abort', () => rej(new Error('aborted'))))
    ) as any;
    await expect(fetchPageHTML('https://e.com', f, 20)).rejects.toThrow('aborted');
  });

  it('propagates network errors', async () => {
    const f = vi.fn(async () => { throw new Error('ECONNRESET'); }) as any;
    await expect(fetchPageHTML('https://e.com', f)).rejects.toThrow('ECONNRESET');
  });
});
