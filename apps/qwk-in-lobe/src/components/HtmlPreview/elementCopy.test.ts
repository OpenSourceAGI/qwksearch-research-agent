import { describe, expect, it } from 'vitest';

import {
  buildHtmlPreviewElementCopyScript,
  HTML_PREVIEW_ELEMENT_COPY_MESSAGE,
  isHtmlPreviewContentClosed,
  isHtmlPreviewElementCopyPayload,
} from './elementCopy';

describe('elementCopy', () => {
  it('detects closed html documents from the trailing chunk', () => {
    expect(isHtmlPreviewContentClosed('<html><body>hi')).toBe(false);
    expect(isHtmlPreviewContentClosed('<html><body>hi</body></html>')).toBe(true);
    expect(isHtmlPreviewContentClosed('')).toBe(false);
  });

  it('builds a click bridge that posts the expected message type', () => {
    const script = buildHtmlPreviewElementCopyScript('frame-1');
    expect(script).toContain(HTML_PREVIEW_ELEMENT_COPY_MESSAGE);
    expect(script).toContain('outerHTML');
    expect(script).toContain('execCommand');
    expect(script).toContain('frame-1');
  });

  it('narrows postMessage payloads', () => {
    expect(isHtmlPreviewElementCopyPayload(null)).toBe(false);
    expect(
      isHtmlPreviewElementCopyPayload({
        type: HTML_PREVIEW_ELEMENT_COPY_MESSAGE,
        html: '<div/>',
        ok: true,
      }),
    ).toBe(true);
    expect(
      isHtmlPreviewElementCopyPayload({
        type: HTML_PREVIEW_ELEMENT_COPY_MESSAGE,
        html: 1,
        ok: true,
      }),
    ).toBe(false);
  });
});
