'use client';

import { AccordionItem, Flexbox, Icon } from '@lobehub/ui';
import { ActionIcon, Text } from '@lobehub/ui/base-ui';
import { createStaticStyles } from 'antd-style';
import { BookMarkedIcon, ExternalLinkIcon, RefreshCwIcon } from 'lucide-react';
import { memo, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { listFavorites, type FavoriteDTO } from '@/features/QwkSearch/ArticlePanel/api';
import { openArticlePanel } from '@/features/QwkSearch/ArticlePanel';
import { featureFlagsSelectors, useServerConfigStore } from '@/store/serverConfig';

const styles = createStaticStyles(({ css, cssVar }) => ({
  empty: css`
    padding-block: 8px;
    padding-inline: 12px;
  `,
  row: css`
    cursor: pointer;

    display: flex;
    gap: 8px;
    align-items: center;

    width: 100%;
    padding-block: 6px;
    padding-inline: 10px;
    border: 0;
    border-radius: ${cssVar.borderRadius};

    color: inherit;
    text-align: start;

    background: transparent;

    &:hover {
      background: ${cssVar.colorFillTertiary};
    }
  `,
  title: css`
    overflow: hidden;
    flex: 1;
    min-width: 0;
    font-size: 13px;
    text-overflow: ellipsis;
    white-space: nowrap;
  `,
}));

interface LibrarySectionProps {
  itemKey: string;
}

/**
 * Sidebar accordion of starred articles — QwkSearch's "library" pattern on
 * LobeHub's Home sidebar. Opens the article panel instead of leaving the app.
 */
const LibrarySection = memo<LibrarySectionProps>(({ itemKey }) => {
  const { t } = useTranslation('qwksearch');
  const enableQwkSearch = useServerConfigStore((s) => featureFlagsSelectors(s).enableQwkSearch);
  const [favorites, setFavorites] = useState<FavoriteDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const result = await listFavorites();
      setFavorites(result.favorites ?? []);
    } catch {
      setError(true);
      setFavorites([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enableQwkSearch) return;
    void refresh();
  }, [enableQwkSearch, refresh]);

  if (!enableQwkSearch) return null;

  return (
    <AccordionItem
      itemKey={itemKey}
      action={
        <ActionIcon
          aria-label={t('library.refresh')}
          icon={RefreshCwIcon}
          loading={loading}
          size={'small'}
          style={{ flex: 'none' }}
          title={t('library.refresh')}
          onClick={(event) => {
            event.stopPropagation();
            void refresh();
          }}
        />
      }
      paddingBlock={4}
      paddingInline={'8px 4px'}
      title={
        <Flexbox horizontal align={'center'} gap={4}>
          <Icon icon={BookMarkedIcon} size={14} />
          <Text ellipsis fontSize={12} type={'secondary'} weight={500}>
            {t('library.title')}
          </Text>
        </Flexbox>
      }
    >
      <Flexbox gap={2} paddingBlock={4}>
        {loading && favorites.length === 0 && (
          <div className={styles.empty}>
            <Text type={'secondary'}>{t('library.loading')}</Text>
          </div>
        )}
        {error && (
          <div className={styles.empty}>
            <Text type={'secondary'}>{t('library.error')}</Text>
          </div>
        )}
        {!loading && !error && favorites.length === 0 && (
          <div className={styles.empty}>
            <Text type={'secondary'}>{t('library.empty')}</Text>
          </div>
        )}
        {favorites.map((fav) => (
          <button
            className={styles.row}
            key={fav.id}
            type={'button'}
            onClick={() => openArticlePanel(fav.url, fav.title ?? undefined)}
          >
            <span className={styles.title}>{fav.title || fav.url}</span>
            <Icon color={'currentColor'} icon={ExternalLinkIcon} size={12} />
          </button>
        ))}
      </Flexbox>
    </AccordionItem>
  );
});

LibrarySection.displayName = 'QwkSearchLibrarySection';

export default LibrarySection;
