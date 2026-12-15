import { HtmlPreview } from '@lobehub/ui';
import type { CSSProperties, ReactNode } from 'react';
import { memo, useCallback, useMemo } from 'react';

import { applyHtmlPreviewBaseUrl } from './applyBaseUrl';
import ClickCopyStaticFrame from './ClickCopyStaticFrame';
import { useHtmlPreviewElementCopy } from './useHtmlPreviewElementCopy';

const hideHtmlPreviewActions = () => null;

interface InlineHtmlPreviewProps {
  animated?: boolean;
  baseUrl?: string;
  className?: string;
  content: string;
  height?: CSSProperties['height'];
  style?: CSSProperties;
  width?: CSSProperties['width'];
}

const InlineHtmlPreview = memo<InlineHtmlPreviewProps>(
  ({ animated, baseUrl, className, content, height = '100%', style, width = '100%' }) => {
    useHtmlPreviewElementCopy();

    const previewContent = useMemo(
      () => applyHtmlPreviewBaseUrl(content, baseUrl),
      [baseUrl, content],
    );

    const bodyRender = useCallback(
      ({
        mode,
        content: bodyContent,
        originalNode,
      }: {
        content: string;
        mode: 'preview' | 'source';
        originalNode: ReactNode;
      }) => {
        if (mode !== 'preview') return originalNode;
        // Keep lobe-ui's streaming shell while tokens are still arriving.
        if (animated) return originalNode;
        return (
          <ClickCopyStaticFrame
            content={bodyContent}
            style={{ height: '100%', minHeight: 0 }}
          />
        );
      },
      [animated],
    );

    return (
      <HtmlPreview
        actionsRender={hideHtmlPreviewActions}
        animated={animated}
        bodyRender={bodyRender}
        className={className}
        copyable={false}
        downloadable={false}
        shadow={false}
        style={{ height, minHeight: 0, overflow: 'hidden', width, ...style }}
        variant={'borderless'}
        styles={{
          content: { height: '100%' },
          iframe: { height: '100%' },
        }}
      >
        {previewContent}
      </HtmlPreview>
    );
  },
);

InlineHtmlPreview.displayName = 'InlineHtmlPreview';

export default InlineHtmlPreview;
