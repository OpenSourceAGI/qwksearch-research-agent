'use client';

import { DraggablePanel, Flexbox, Icon, Input, Markdown } from '@lobehub/ui';
import { ActionIcon, Button, Skeleton, Tag, Text } from '@lobehub/ui/base-ui';
import { createStaticStyles } from 'antd-style';
import {
  BookOpenIcon,
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  SendIcon,
  SparklesIcon,
  StarIcon,
  XIcon,
} from 'lucide-react';
import { memo, useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { extractMarkdownOutline } from './articleOutline';
import ArticleOutline from './ArticleOutline';
import ArticleSidebarTabs, {
  articleTabIds,
  type ArticleSidebarTab,
} from './ArticleSidebarTabs';
import {
  ARTICLE_PANEL_MIN_WIDTH,
  articleBodyMarkdown,
  useArticlePanelStore,
} from './store';
import { useArticleLinkInterceptor } from './useArticleLinkInterceptor';

const styles = createStaticStyles(({ css, cssVar }) => ({
  body: css`
    overflow-y: auto;
    flex: 1 1 auto;
    min-height: 0;
    padding-block: 12px 24px;
    padding-inline: 20px;
  `,
  cite: css`
    font-size: 12px;
    color: ${cssVar.colorTextTertiary};
    word-break: break-word;

    a {
      color: inherit;
    }
  `,
  container: css`
    height: 100%;
    background: ${cssVar.colorBgContainer};
  `,
  followup: css`
    justify-content: flex-start;
    height: auto;
    padding-block: 6px;
    text-align: start;
    white-space: normal;
  `,
  header: css`
    flex: none;
    padding-block: 12px;
    padding-inline: 16px 12px;
    border-block-end: 1px solid ${cssVar.colorBorderSecondary};
  `,
  main: css`
    overflow: hidden;
    flex: 1 1 auto;
    min-height: 0;
  `,
  outlineRail: css`
    overflow-y: auto;
    flex: none;
    width: 168px;
    min-height: 0;
    padding-block: 8px;
    padding-inline: 8px;
    border-inline-start: 1px solid ${cssVar.colorBorderSecondary};
  `,
  qaAnswer: css`
    padding-block: 8px;
    padding-inline: 12px;
    border-radius: ${cssVar.borderRadiusLG};
    background: ${cssVar.colorFillQuaternary};
  `,
  qaQuestion: css`
    font-weight: 600;
  `,
  question: css`
    flex: none;
    padding-block: 12px;
    padding-inline: 16px;
    border-block-start: 1px solid ${cssVar.colorBorderSecondary};
    background: ${cssVar.colorBgContainer};
  `,
  section: css`
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.02em;
    color: ${cssVar.colorTextSecondary};
    text-transform: uppercase;
  `,
  title: css`
    overflow: hidden;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;

    font-size: 15px;
    font-weight: 600;
    line-height: 1.35;
  `,
}));

interface ArticleBodyProps {
  sidebarTab: ArticleSidebarTab;
  onSidebarTabChange: (tab: ArticleSidebarTab) => void;
}

const ArticleBody = memo<ArticleBodyProps>(({ sidebarTab, onSidebarTabChange }) => {
  const { t } = useTranslation('qwksearch');
  const bodyRef = useRef<HTMLDivElement>(null);
  const [article, loading, error, followups, generatingFollowups, qa, asking] =
    useArticlePanelStore((s) => [
      s.article,
      s.loading,
      s.error,
      s.followups,
      s.generatingFollowups,
      s.qa,
      s.asking,
    ]);
  const [generateFollowups, ask] = useArticlePanelStore((s) => [s.generateFollowups, s.ask]);

  const body = useMemo(() => articleBodyMarkdown(article), [article]);
  const outline = useMemo(() => extractMarkdownOutline(body), [body]);

  if (loading) {
    return (
      <Flexbox gap={12} padding={20}>
        <Text type={'secondary'}>{t('article.loading')}</Text>
        <Skeleton.Text rows={8} />
      </Flexbox>
    );
  }

  if (error && !article) {
    return (
      <Flexbox align={'center'} gap={8} padding={24} style={{ textAlign: 'center' }}>
        <Icon icon={BookOpenIcon} size={32} />
        <Text type={'secondary'}>{t(`article.error.${error}`)}</Text>
      </Flexbox>
    );
  }

  if (!article) {
    return (
      <Flexbox align={'center'} gap={8} padding={24} style={{ textAlign: 'center' }}>
        <Icon icon={BookOpenIcon} size={32} />
        <Text type={'secondary'}>{t('article.empty')}</Text>
      </Flexbox>
    );
  }

  const questionsIds = articleTabIds('qwk-article', 'questions');
  const outlineIds = articleTabIds('qwk-article', 'outline');

  return (
    <>
      <ArticleSidebarTabs
        idBase={'qwk-article'}
        value={sidebarTab}
        onValueChange={onSidebarTabChange}
      />
      <Flexbox horizontal className={styles.main}>
        <Flexbox
          ref={bodyRef}
          aria-labelledby={questionsIds.tab}
          className={styles.body}
          gap={20}
          id={questionsIds.panel}
          role={sidebarTab === 'questions' ? 'tabpanel' : undefined}
        >
          {article.cite && (
            <div
              className={styles.cite}
              dangerouslySetInnerHTML={{ __html: sanitizeCite(article.cite) }}
            />
          )}

          <Markdown variant={'chat'}>{body}</Markdown>

          {sidebarTab === 'questions' && (
            <>
              <Flexbox gap={8}>
                <Flexbox horizontal align={'center'} justify={'space-between'}>
                  <span className={styles.section}>{t('article.followups.title')}</span>
                  <Button
                    icon={<Icon icon={SparklesIcon} />}
                    loading={generatingFollowups}
                    size={'small'}
                    type={'text'}
                    onClick={generateFollowups}
                  >
                    {t('article.followups.generate')}
                  </Button>
                </Flexbox>
                {followups.map((question) => (
                  <Button
                    className={styles.followup}
                    disabled={asking}
                    key={question}
                    size={'small'}
                    type={'default'}
                    onClick={() => ask(question)}
                  >
                    {question}
                  </Button>
                ))}
              </Flexbox>

              {qa.length > 0 && (
                <Flexbox gap={12}>
                  <span className={styles.section}>{t('article.qa.title')}</span>
                  {qa.map((entry, index) => (
                    <Flexbox gap={6} key={`${index}-${entry.question}`}>
                      <span className={styles.qaQuestion}>{entry.question}</span>
                      <div className={styles.qaAnswer}>
                        <Markdown variant={'chat'}>{entry.answer}</Markdown>
                      </div>
                    </Flexbox>
                  ))}
                </Flexbox>
              )}

              {error && <Text type={'danger'}>{t(`article.error.${error}`)}</Text>}
            </>
          )}
        </Flexbox>

        {sidebarTab === 'outline' && (
          <aside
            aria-labelledby={outlineIds.tab}
            className={styles.outlineRail}
            id={outlineIds.panel}
            role={'tabpanel'}
          >
            <ArticleOutline items={outline} scrollRoot={bodyRef.current} />
          </aside>
        )}
      </Flexbox>
    </>
  );
});

/** The citation string is server-built HTML with only b/i/a tags; strip anything else. */
const sanitizeCite = (cite: string) =>
  cite
    .replaceAll(/<(?!\/?[bia]\b)[^>]*>/gi, '')
    .replaceAll(/\son\w+="[^"]*"/gi, '')
    .replaceAll(/javascript:/gi, '');

const QuestionInput = memo(() => {
  const { t } = useTranslation('qwksearch');
  const [value, setValue] = useState('');
  const [ask, asking, hasArticle] = useArticlePanelStore((s) => [s.ask, s.asking, !!s.article]);

  const submit = useCallback(async () => {
    const question = value.trim();
    if (!question) return;
    setValue('');
    await ask(question);
  }, [ask, value]);

  if (!hasArticle) return null;

  return (
    <Flexbox horizontal className={styles.question} gap={8}>
      <Input
        disabled={asking}
        placeholder={t('article.ask.placeholder')}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onPressEnter={submit}
      />
      <Button
        disabled={!value.trim()}
        icon={<Icon icon={SendIcon} />}
        loading={asking}
        type={'primary'}
        onClick={submit}
      >
        {t('article.ask.submit')}
      </Button>
    </Flexbox>
  );
});

const ArticleHeader = memo(() => {
  const { t } = useTranslation('qwksearch');
  const [article, url, isFavorite, favoriteLoading] = useArticlePanelStore((s) => [
    s.article,
    s.url,
    s.isFavorite,
    s.favoriteLoading,
  ]);
  const [closePanel, toggleFavorite] = useArticlePanelStore((s) => [s.closePanel, s.toggleFavorite]);
  const [copied, setCopied] = useState(false);

  const copy = useCallback(async () => {
    if (!article) return;
    await navigator.clipboard.writeText(articleBodyMarkdown(article));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }, [article]);

  return (
    <Flexbox className={styles.header} gap={8}>
      <Flexbox horizontal align={'flex-start'} gap={8} justify={'space-between'}>
        <Flexbox flex={1} gap={4} style={{ minWidth: 0 }}>
          <span className={styles.title}>{article?.title || t('article.title')}</span>
          <Flexbox horizontal align={'center'} gap={6} wrap={'wrap'}>
            {article?.source && <Tag>{article.source}</Tag>}
            {article?.word_count ? (
              <Text style={{ fontSize: 12 }} type={'secondary'}>
                {t('article.wordCount', { count: article.word_count })}
              </Text>
            ) : null}
            {article?.via && (
              <Text style={{ fontSize: 12 }} type={'secondary'}>
                {t(`article.via.${article.via}`)}
              </Text>
            )}
          </Flexbox>
        </Flexbox>
        <Flexbox horizontal gap={2}>
          <ActionIcon
            active={isFavorite}
            aria-label={isFavorite ? t('article.actions.unfavorite') : t('article.actions.favorite')}
            disabled={!article}
            icon={StarIcon}
            loading={favoriteLoading}
            size={'small'}
            title={isFavorite ? t('article.actions.unfavorite') : t('article.actions.favorite')}
            onClick={toggleFavorite}
          />
          <ActionIcon
            aria-label={copied ? t('article.actions.copied') : t('article.actions.copy')}
            disabled={!article}
            icon={copied ? CheckIcon : CopyIcon}
            size={'small'}
            title={copied ? t('article.actions.copied') : t('article.actions.copy')}
            onClick={copy}
          />
          <ActionIcon
            aria-label={t('article.actions.openOriginal')}
            disabled={!url}
            icon={ExternalLinkIcon}
            size={'small'}
            title={t('article.actions.openOriginal')}
            onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}
          />
          <ActionIcon
            aria-label={t('article.actions.close')}
            icon={XIcon}
            size={'small'}
            title={t('article.actions.close')}
            onClick={closePanel}
          />
        </Flexbox>
      </Flexbox>
    </Flexbox>
  );
});

/**
 * Article extract side panel — QwkSearch's "read the source beside the chat"
 * feature on top of LobeHub. Mounted once in the main layout; opens whenever a
 * chat message link is clicked or `openArticlePanel()` is called.
 */
const ArticlePanel = memo(() => {
  useArticleLinkInterceptor();
  const [isOpen, width, hasArticle] = useArticlePanelStore((s) => [s.isOpen, s.width, !!s.article]);
  const [closePanel, setWidth] = useArticlePanelStore((s) => [s.closePanel, s.setWidth]);
  const [sidebarTab, setSidebarTab] = useState<ArticleSidebarTab>('questions');

  return (
    <DraggablePanel
      destroyOnClose
      expand={isOpen}
      minWidth={ARTICLE_PANEL_MIN_WIDTH}
      placement={'right'}
      showHandleWhenCollapsed={false}
      size={{ height: '100%', width }}
      onExpandChange={(expand) => {
        if (!expand) closePanel();
      }}
      onSizeChange={(_, size) => {
        if (size?.width) setWidth(Number.parseInt(String(size.width), 10));
      }}
    >
      <Flexbox className={styles.container}>
        <ArticleHeader />
        <ArticleBody sidebarTab={sidebarTab} onSidebarTabChange={setSidebarTab} />
        {hasArticle && sidebarTab === 'questions' && <QuestionInput />}
      </Flexbox>
    </DraggablePanel>
  );
});

ArticlePanel.displayName = 'QwkSearchArticlePanel';

export default ArticlePanel;
