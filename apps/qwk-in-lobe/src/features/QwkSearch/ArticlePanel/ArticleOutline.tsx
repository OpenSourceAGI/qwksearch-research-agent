'use client';

import { Flexbox } from '@lobehub/ui';
import { Text } from '@lobehub/ui/base-ui';
import { createStaticStyles, cx } from 'antd-style';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';

import {
  type ArticleOutlineItem,
  scrollToOutlineTitle,
} from './articleOutline';

const styles = createStaticStyles(({ css, cssVar }) => ({
  empty: css`
    padding-block: 16px;
    padding-inline: 4px;
  `,
  item: css`
    cursor: pointer;

    display: block;
    width: 100%;
    padding-block: 6px;
    padding-inline: 8px;
    border: 0;
    border-radius: ${cssVar.borderRadius};

    font-size: 13px;
    line-height: 1.4;
    color: ${cssVar.colorTextSecondary};
    text-align: start;
    text-decoration: none;

    background: transparent;

    &:hover {
      color: ${cssVar.colorText};
      background: ${cssVar.colorFillTertiary};
    }

    &:focus-visible {
      outline: 2px solid ${cssVar.colorPrimary};
      outline-offset: 2px;
    }
  `,
  list: css`
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding-block: 8px;
  `,
}));

interface ArticleOutlineProps {
  items: ArticleOutlineItem[];
  /** Scroll root that contains the rendered article headings. */
  scrollRoot: HTMLElement | null;
}

const ArticleOutline = memo<ArticleOutlineProps>(({ items, scrollRoot }) => {
  const { t } = useTranslation('qwksearch');

  if (items.length === 0) {
    return (
      <div className={styles.empty}>
        <Text type={'secondary'}>{t('article.outline.empty')}</Text>
      </div>
    );
  }

  return (
    <Flexbox className={styles.list} role={'navigation'} aria-label={t('article.outline.label')}>
      {items.map((item) => (
        <button
          className={cx(styles.item)}
          key={item.key}
          style={{ paddingInlineStart: 8 + (item.depth - 1) * 12 }}
          type={'button'}
          onClick={() => scrollToOutlineTitle(item.title, scrollRoot)}
        >
          {item.title}
        </button>
      ))}
    </Flexbox>
  );
});

ArticleOutline.displayName = 'QwkSearchArticleOutline';

export default ArticleOutline;
