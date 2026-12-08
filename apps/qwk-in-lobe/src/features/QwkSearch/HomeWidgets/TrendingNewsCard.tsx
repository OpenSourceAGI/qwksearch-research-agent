'use client';

import { Flexbox, Icon } from '@lobehub/ui';
import { ActionIcon, Button, Text } from '@lobehub/ui/base-ui';
import { createStaticStyles } from 'antd-style';
import { NewspaperIcon, RefreshCwIcon } from 'lucide-react';
import { memo, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useTrendingNews } from 'trending-news-api';

import RailCard from '@/features/Home/components/RailCard';

import { openArticlePanel } from '../ArticlePanel';

/** Same-origin Worker route; falls back to the public qwksearch.com API. */
export const DEFAULT_TRENDING_NEWS_ENDPOINT = '/api/news/trending';
export const FALLBACK_TRENDING_NEWS_ENDPOINT = 'https://qwksearch.com/api/news/trending';

const styles = createStaticStyles(({ css, cssVar }) => ({
  empty: css`
    padding-block: 4px;
  `,
  link: css`
    cursor: pointer;

    overflow: hidden;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;

    margin: 0;
    padding: 0;
    border: 0;

    font: inherit;
    font-size: 13px;
    line-height: 1.4;
    color: ${cssVar.colorText};
    text-align: start;
    text-decoration: none;

    background: none;

    &:hover {
      color: ${cssVar.colorPrimary};
    }
  `,
  meta: css`
    font-size: 11px;
    color: ${cssVar.colorTextQuaternary};
  `,
  row: css`
    padding-block: 6px;
    border-block-end: 1px solid ${cssVar.colorFillTertiary};

    &:last-child {
      border-block-end: 0;
    }
  `,
  topic: css`
    margin-block-end: 2px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.02em;
    color: ${cssVar.colorTextSecondary};
    text-transform: uppercase;
  `,
}));

interface TrendingNewsCardProps {
  apiEndpoint?: string;
  maxTopics?: number;
}

/**
 * LobeHub-styled trending news rail card. Reuses `trending-news-api`'s data
 * hook; does not mount the package's own white-card UI so it matches Home rail
 * chrome (RailCard + antd-style tokens).
 */
const TrendingNewsCard = memo<TrendingNewsCardProps>(
  ({ apiEndpoint = DEFAULT_TRENDING_NEWS_ENDPOINT, maxTopics = 6 }) => {
    const { t } = useTranslation('qwksearch');
    const [collapsed, setCollapsed] = useState(false);
    const [endpoint, setEndpoint] = useState(apiEndpoint);
    const { data, error, loading, retry } = useTrendingNews({
      apiEndpoint: endpoint,
      limit: maxTopics,
      source: 'hckrnews',
    });

    const topics = useMemo(() => (data?.topics ?? []).slice(0, maxTopics), [data, maxTopics]);

    const onRetry = () => {
      if (endpoint === DEFAULT_TRENDING_NEWS_ENDPOINT && error) {
        setEndpoint(FALLBACK_TRENDING_NEWS_ENDPOINT);
      }
      retry();
    };

    return (
      <RailCard
        collapsed={collapsed}
        count={topics.length || undefined}
        title={
          <Flexbox horizontal align={'center'} gap={6}>
            <Icon icon={NewspaperIcon} size={14} />
            {t('home.trending.title')}
          </Flexbox>
        }
        action={
          <ActionIcon
            aria-label={t('home.trending.refresh')}
            icon={RefreshCwIcon}
            loading={loading}
            size={'small'}
            title={t('home.trending.refresh')}
            onClick={onRetry}
          />
        }
        onCollapsedChange={setCollapsed}
      >
        {loading && topics.length === 0 && (
          <div className={styles.empty}>
            <Text type={'secondary'}>{t('home.trending.loading')}</Text>
          </div>
        )}

        {!loading && error && topics.length === 0 && (
          <Flexbox className={styles.empty} gap={8}>
            <Text type={'secondary'}>{t('home.trending.error')}</Text>
            <Button size={'small'} type={'default'} onClick={onRetry}>
              {t('home.trending.retry')}
            </Button>
          </Flexbox>
        )}

        {!loading && !error && topics.length === 0 && (
          <div className={styles.empty}>
            <Text type={'secondary'}>{t('home.trending.empty')}</Text>
          </div>
        )}

        <Flexbox gap={0}>
          {topics.map((topic) => {
            const lead = topic.articles[0];
            if (!lead?.url) return null;
            return (
              <Flexbox className={styles.row} gap={2} key={topic.topic}>
                <span className={styles.topic}>{topic.topic}</span>
                <button
                  className={styles.link}
                  type={'button'}
                  onClick={() => openArticlePanel(lead.url!, lead.title)}
                >
                  {lead.title}
                </button>
                {lead.source && <span className={styles.meta}>{lead.source}</span>}
              </Flexbox>
            );
          })}
        </Flexbox>
      </RailCard>
    );
  },
);

TrendingNewsCard.displayName = 'QwkSearchTrendingNewsCard';

export default TrendingNewsCard;
