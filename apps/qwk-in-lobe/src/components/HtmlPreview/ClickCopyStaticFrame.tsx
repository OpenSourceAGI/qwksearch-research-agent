'use client';

import type { CSSProperties } from 'react';
import { memo, useEffect, useId, useMemo, useState } from 'react';

import { buildHtmlPreviewElementCopyScript } from './elementCopy';

/** Match `@lobehub/ui` HtmlPreview default sandbox (no allow-same-origin). */
const DEFAULT_SANDBOX = 'allow-scripts allow-forms allow-modals';
const AUTO_HEIGHT_MESSAGE_TYPE = 'qwk-html-preview-resize';
const DEFAULT_HEIGHT = 400;

const buildAutoHeightScript = (frameId: string) => `
(function () {
  var frameId = ${JSON.stringify(frameId)};
  function post() {
    try {
      var h = Math.max(
        document.documentElement.scrollHeight,
        document.body ? document.body.scrollHeight : 0,
      );
      parent.postMessage({ type: ${JSON.stringify(AUTO_HEIGHT_MESSAGE_TYPE)}, frameId: frameId, height: h }, '*');
    } catch (_) {}
  }
  function attach() {
    post();
    try {
      var ro = new ResizeObserver(post);
      if (document.body) ro.observe(document.body);
      if (document.documentElement) ro.observe(document.documentElement);
    } catch (_) {}
    window.addEventListener('load', post);
    window.addEventListener('resize', post);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', attach);
  } else {
    attach();
  }
})();
`;

const buildSrcDoc = (content: string, frameId: string): string => {
  const head = `<style>html,body{margin:0;padding:0;color-scheme:light dark;}</style><script>${buildHtmlPreviewElementCopyScript(frameId)}<\/script><script>${buildAutoHeightScript(frameId)}<\/script>`;
  const lower = content.toLowerCase();
  const hasHtmlTag = lower.includes('<html');

  if (!hasHtmlTag) {
    return `<!DOCTYPE html><html><head>${head}</head><body>${content}</body></html>`;
  }

  const headOpenMatch = content.match(/<head\b[^>]*>/i);
  if (headOpenMatch) {
    const idx = headOpenMatch.index! + headOpenMatch[0].length;
    return content.slice(0, idx) + head + content.slice(idx);
  }

  const headCloseIdx = lower.indexOf('</head');
  if (headCloseIdx !== -1) {
    return content.slice(0, headCloseIdx) + head + content.slice(headCloseIdx);
  }

  const htmlOpenMatch = content.match(/<html\b[^>]*>/i);
  if (htmlOpenMatch) {
    const idx = htmlOpenMatch.index! + htmlOpenMatch[0].length;
    return content.slice(0, idx) + `<head>${head}</head>` + content.slice(idx);
  }

  return `<!DOCTYPE html><html><head>${head}</head><body>${content}</body></html>`;
};

export interface ClickCopyStaticFrameProps {
  content: string;
  defaultHeight?: number;
  style?: CSSProperties;
  title?: string;
}

/**
 * Static sandboxed HTML preview with click-to-copy on any rendered element.
 * Used as HtmlPreview `bodyRender` so Source mode still shows the original
 * children (no bridge script in the highlighter).
 */
const ClickCopyStaticFrame = memo<ClickCopyStaticFrameProps>(
  ({ content, defaultHeight = DEFAULT_HEIGHT, style, title = 'HTML Preview' }) => {
    const frameId = useId();
    const [height, setHeight] = useState(defaultHeight);

    const srcDoc = useMemo(() => buildSrcDoc(content, frameId), [content, frameId]);

    useEffect(() => {
      const onMessage = (event: MessageEvent) => {
        const data = event.data;
        if (!data || typeof data !== 'object') return;
        if (data.type !== AUTO_HEIGHT_MESSAGE_TYPE) return;
        if (data.frameId !== frameId) return;
        const next = Number(data.height);
        if (!Number.isFinite(next) || next <= 0) return;
        const floored = Math.max(next, defaultHeight);
        setHeight((prev) => (Math.abs(prev - floored) < 1 ? prev : floored));
      };
      window.addEventListener('message', onMessage);
      return () => window.removeEventListener('message', onMessage);
    }, [defaultHeight, frameId]);

    return (
      <iframe
        srcDoc={srcDoc}
        title={title}
        sandbox={DEFAULT_SANDBOX}
        style={{
          border: 0,
          display: 'block',
          height,
          maxHeight: '100%',
          width: '100%',
          ...style,
        }}
      />
    );
  },
);

ClickCopyStaticFrame.displayName = 'ClickCopyStaticFrame';

export default ClickCopyStaticFrame;
