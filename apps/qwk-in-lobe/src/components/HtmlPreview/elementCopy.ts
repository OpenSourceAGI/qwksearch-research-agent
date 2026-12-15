/** postMessage type from the sandboxed HTML preview iframe → host. */
export const HTML_PREVIEW_ELEMENT_COPY_MESSAGE = 'qwk-html-preview-element-copy';

/** Cap clipboard payload so a full-page click cannot freeze the UI. */
export const HTML_PREVIEW_ELEMENT_COPY_MAX_CHARS = 200_000;

/**
 * Same closing heuristic as `@lobehub/ui` HtmlPreview: once `</html>` appears
 * the streaming shell can yield to a static click-to-copy frame.
 */
export const isHtmlPreviewContentClosed = (content: string): boolean => {
  if (!content) return false;
  return content.slice(-1024).toLowerCase().includes('</html>');
};

export interface HtmlPreviewElementCopyPayload {
  frameId?: string;
  html: string;
  ok: boolean;
  tag?: string;
  type: typeof HTML_PREVIEW_ELEMENT_COPY_MESSAGE;
}

export const isHtmlPreviewElementCopyPayload = (
  data: unknown,
): data is HtmlPreviewElementCopyPayload => {
  if (!data || typeof data !== 'object') return false;
  const payload = data as Record<string, unknown>;
  return (
    payload.type === HTML_PREVIEW_ELEMENT_COPY_MESSAGE &&
    typeof payload.html === 'string' &&
    typeof payload.ok === 'boolean'
  );
};

/**
 * In-iframe bridge: on click, copy the target element's outerHTML and notify
 * the parent (toast). Runs under the default HtmlPreview sandbox
 * (`allow-scripts`, no `allow-same-origin`), so clipboard work stays in-frame.
 */
export const buildHtmlPreviewElementCopyScript = (frameId: string): string => `
(function () {
  var FRAME_ID = ${JSON.stringify(frameId)};
  var MSG = ${JSON.stringify(HTML_PREVIEW_ELEMENT_COPY_MESSAGE)};
  var MAX = ${HTML_PREVIEW_ELEMENT_COPY_MAX_CHARS};

  function copyText(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;padding:0;border:0;opacity:0;';
      document.documentElement.appendChild(ta);
      ta.focus();
      ta.select();
      var ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (_) {
      return false;
    }
  }

  function flash(el) {
    try {
      var prev = el.style.outline;
      el.style.outline = '2px solid #2f54eb';
      setTimeout(function () {
        el.style.outline = prev;
      }, 220);
    } catch (_) {}
  }

  function resolveTarget(raw) {
    var el = raw;
    if (!el) return null;
    if (el.nodeType !== 1) el = el.parentElement;
    if (!el || el === document.documentElement) return null;
    return el;
  }

  document.addEventListener(
    'click',
    function (event) {
      var el = resolveTarget(event.target);
      if (!el) return;

      var html = '';
      try {
        html = el.outerHTML || '';
      } catch (_) {
        return;
      }
      if (!html) return;
      if (html.length > MAX) html = html.slice(0, MAX);

      var ok = copyText(html);
      flash(el);

      try {
        parent.postMessage(
          {
            type: MSG,
            frameId: FRAME_ID,
            html: html,
            ok: ok,
            tag: (el.tagName || '').toLowerCase(),
          },
          '*',
        );
      } catch (_) {}
    },
    true,
  );
})();
`;
