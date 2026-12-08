'use client';

import { createStaticStyles, cx } from 'antd-style';
import { memo, useRef } from 'react';
import { useTranslation } from 'react-i18next';

export type ArticleSidebarTab = 'outline' | 'questions';

const TABS: ArticleSidebarTab[] = ['questions', 'outline'];

export const articleTabIds = (idBase: string, tab: ArticleSidebarTab) => ({
  panel: `${idBase}-panel-${tab}`,
  tab: `${idBase}-tab-${tab}`,
});

const styles = createStaticStyles(({ css, cssVar }) => ({
  list: css`
    display: flex;
    flex: none;
    gap: 4px;
    padding-block: 0;
    padding-inline: 16px;
    border-block-end: 1px solid ${cssVar.colorBorderSecondary};
  `,
  tab: css`
    cursor: pointer;

    margin-block-end: -1px;
    padding-block: 8px;
    padding-inline: 12px;
    border: 0;
    border-block-end: 2px solid transparent;
    border-radius: ${cssVar.borderRadius} ${cssVar.borderRadius} 0 0;

    font-size: 13px;
    font-weight: 500;
    color: ${cssVar.colorTextSecondary};

    background: transparent;

    &:hover {
      color: ${cssVar.colorText};
    }

    &:focus-visible {
      outline: 2px solid ${cssVar.colorPrimary};
      outline-offset: 2px;
    }
  `,
  tabActive: css`
    color: ${cssVar.colorText};
    border-block-end-color: ${cssVar.colorPrimary};
  `,
}));

interface ArticleSidebarTabsProps {
  idBase: string;
  onValueChange: (tab: ArticleSidebarTab) => void;
  value: ArticleSidebarTab;
}

/**
 * Questions | Outline switcher for the article panel sidebar, following the
 * research-agent-ui WAI-ARIA tabs pattern (roving tabindex, arrows, Home/End).
 */
const ArticleSidebarTabs = memo<ArticleSidebarTabsProps>(({ idBase, onValueChange, value }) => {
  const { t } = useTranslation('qwksearch');
  const refs = useRef<Partial<Record<ArticleSidebarTab, HTMLButtonElement | null>>>({});

  const select = (tab: ArticleSidebarTab) => {
    onValueChange(tab);
    refs.current[tab]?.focus();
  };

  const onKeyDown = (event: React.KeyboardEvent, index: number) => {
    const last = TABS.length - 1;
    const next =
      event.key === 'ArrowRight'
        ? index === last
          ? 0
          : index + 1
        : event.key === 'ArrowLeft'
          ? index === 0
            ? last
            : index - 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    select(TABS[next]);
  };

  return (
    <div aria-label={t('article.sidebar.label')} className={styles.list} role={'tablist'}>
      {TABS.map((tab, index) => {
        const selected = tab === value;
        const ids = articleTabIds(idBase, tab);
        return (
          <button
            aria-controls={ids.panel}
            aria-selected={selected}
            className={cx(styles.tab, selected && styles.tabActive)}
            id={ids.tab}
            key={tab}
            ref={(el) => {
              refs.current[tab] = el;
            }}
            role={'tab'}
            tabIndex={selected ? 0 : -1}
            type={'button'}
            onClick={() => onValueChange(tab)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            {t(`article.sidebar.${tab}`)}
          </button>
        );
      })}
    </div>
  );
});

ArticleSidebarTabs.displayName = 'QwkSearchArticleSidebarTabs';

export default ArticleSidebarTabs;
