'use client';

import { type MarkdownProps } from '@lobehub/ui';
import { type ReactNode, useCallback, useMemo, useState } from 'react';

import {
  HtmlPreviewDrawer,
  isHtmlPreviewContentClosed,
  useHtmlPreviewElementCopy,
} from '@/components/HtmlPreview';
import ClickCopyStaticFrame from '@/components/HtmlPreview/ClickCopyStaticFrame';
import { useUserStore } from '@/store/user';
import { userGeneralSettingsSelectors } from '@/store/user/selectors';

import { type MarkdownElement, markdownElements } from '../Markdown/plugins';

// Honor each plugin's declared `scope`: this hook renders assistant / grouped
// messages, so user-only constructs (skill, tool, action, mention, …) must not
// be parsed here — otherwise a `<skill … />` the model happens to echo back
// would render as an interactive chip. Mirrors the `scope !== 'assistant'`
// filter on the user-message hook.
const assistantMarkdownElements = markdownElements.filter((s) => s.scope !== 'user');

const rehypePlugins = assistantMarkdownElements
  .map((element: MarkdownElement) => element.rehypePlugin)
  .filter(Boolean);
const remarkPlugins = assistantMarkdownElements
  .map((element: MarkdownElement) => element.remarkPlugin)
  .filter(Boolean);

interface UseChatMarkdownOptions {
  citations?: MarkdownProps['citations'];
  enableStream?: boolean;
  id: string;
  isGenerating: boolean;
}

export const useChatMarkdown = ({
  id,
  isGenerating,
  citations,
  enableStream = true,
}: UseChatMarkdownOptions): {
  drawer: ReactNode;
  markdownProps: Partial<MarkdownProps>;
} => {
  const { transitionMode } = useUserStore(userGeneralSettingsSelectors.config);
  const animated = enableStream && transitionMode === 'fadeIn' && isGenerating;

  const [drawerContent, setDrawerContent] = useState<string | null>(null);

  useHtmlPreviewElementCopy();

  const components = useMemo(
    () =>
      Object.fromEntries(
        markdownElements.map((element: MarkdownElement) => {
          const Component = element.Component;
          return [element.tag, (props: any) => <Component {...props} id={id} />];
        }),
      ),
    [id],
  );

  const htmlBodyRender = useCallback(
    ({
      mode,
      content,
      originalNode,
    }: {
      content: string;
      mode: 'preview' | 'source';
      originalNode: ReactNode;
    }) => {
      if (mode !== 'preview') return originalNode;
      // Keep lobe-ui streaming shell/loading until the document closes or the
      // assistant finishes generating — then swap in click-to-copy.
      if (isGenerating && !isHtmlPreviewContentClosed(content)) return originalNode;
      return <ClickCopyStaticFrame content={content} />;
    },
    [isGenerating],
  );

  const onExpand = useCallback((content: string) => setDrawerContent(content), []);

  const markdownProps = useMemo(
    () =>
      ({
        animated,
        citations,
        componentProps: {
          html: {
            bodyRender: htmlBodyRender,
            onExpand,
          },
        },
        components,
        enableCustomFootnotes: true,
        enableHtmlPreview: true,
        enableStream,
        rehypePlugins,
        remarkPlugins,
        showFootnotes: !citations?.length || citations.every((item) => item.title !== item.url),
      }) satisfies Partial<MarkdownProps>,
    [animated, citations, components, enableStream, htmlBodyRender, onExpand],
  );

  const drawer = useMemo(
    () =>
      drawerContent ? (
        <HtmlPreviewDrawer
          content={drawerContent}
          open={!!drawerContent}
          onClose={() => setDrawerContent(null)}
        />
      ) : null,
    [drawerContent],
  );

  return useMemo(() => ({ drawer, markdownProps }), [drawer, markdownProps]);
};
