'use client';

import { Flexbox } from '@lobehub/ui';
import { Input } from '@lobehub/ui';
import { Button, Skeleton, Switch, Text, toast } from '@lobehub/ui/base-ui';
import { createStaticStyles } from 'antd-style';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { SettingsSearchAnchor } from '@/features/SettingsSearch/anchor';

import {
  type EnginesByCategory,
  type SearchEngineInfo,
  fetchEnabledEngines,
  fetchEngineCatalog,
  saveEnabledEngines,
  SearchEnginesApiError,
} from './api';

const FAVICON_URL = (domain: string) =>
  `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=32`;

const styles = createStaticStyles(({ css, cssVar }) => ({
  categoryTabs: css`
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-block-end: 12px;
  `,
  engineList: css`
    display: flex;
    flex-direction: column;
    gap: 2px;
    max-height: 420px;
    overflow: auto;
    padding-block-end: 8px;
  `,
  engineRow: css`
    display: flex;
    gap: 10px;
    align-items: center;
    justify-content: space-between;

    padding-block: 8px;
    padding-inline: 10px;
    border-radius: ${cssVar.borderRadius};

    &:hover {
      background: ${cssVar.colorFillTertiary};
    }
  `,
  favicon: css`
    flex: none;
    width: 20px;
    height: 20px;
    object-fit: contain;
    border-radius: 3px;
  `,
  faviconFallback: css`
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;

    width: 20px;
    height: 20px;
    border-radius: 3px;

    font-size: 10px;
    font-weight: 700;
    color: ${cssVar.colorTextTertiary};

    background: ${cssVar.colorFillSecondary};
  `,
  filter: css`
    margin-block-end: 12px;
  `,
  meta: css`
    display: flex;
    flex: 1;
    gap: 10px;
    align-items: center;
    min-width: 0;
  `,
  title: css`
    margin-block-end: 4px;
    font-size: 14px;
    font-weight: 600;
  `,
}));

const EngineFavicon = memo(({ domain, name }: { domain?: null | string; name: string }) => {
  const [errored, setErrored] = useState(false);
  if (!domain || errored) {
    return <div className={styles.faviconFallback}>{name[0]?.toUpperCase() ?? '?'}</div>;
  }
  return (
    <img
      alt=""
      className={styles.favicon}
      height={20}
      src={FAVICON_URL(domain)}
      width={20}
      onError={() => setErrored(true)}
    />
  );
});

EngineFavicon.displayName = 'SearchEngineFavicon';

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : String(error ?? '');

const isUnauthorized = (error: unknown) =>
  error instanceof SearchEnginesApiError && error.status === 401;

/**
 * Per-engine enable/disable UI for the Search & Sources pane — the LobeHub
 * port of QwkSearch's SearchEngines settings section.
 */
const SearchEnginesPanel = memo(() => {
  const { t } = useTranslation('qwksearch');
  const [catalog, setCatalog] = useState<EnginesByCategory>({});
  const [enabled, setEnabled] = useState<Set<string>>(new Set());
  const [activeCategory, setActiveCategory] = useState('');
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [loadError, setLoadError] = useState<string>();

  useEffect(() => {
    let cancelled = false;

    Promise.all([fetchEngineCatalog(), fetchEnabledEngines()])
      .then(([engines, enabledEngines]) => {
        if (cancelled) return;
        setCatalog(engines);
        setEnabled(new Set(enabledEngines));
        const first = Object.keys(engines).sort()[0] ?? '';
        setActiveCategory(first);
      })
      .catch((error) => {
        if (cancelled) return;
        setNeedsLogin(isUnauthorized(error));
        setLoadError(errorMessage(error));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const categories = useMemo(() => Object.keys(catalog).sort(), [catalog]);

  const visibleEngines = useMemo(() => {
    const list = catalog[activeCategory] ?? [];
    const q = filter.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (engine) =>
        engine.name.toLowerCase().includes(q) ||
        (engine.description ?? '').toLowerCase().includes(q),
    );
  }, [activeCategory, catalog, filter]);

  const persist = useCallback(async (next: Set<string>) => {
    setSaving(true);
    try {
      const saved = await saveEnabledEngines([...next]);
      setEnabled(new Set(saved));
      toast.success(t('search.engines.saved'));
    } catch (error) {
      toast.error(
        isUnauthorized(error)
          ? t('search.error.loginRequired')
          : t('search.engines.saveFailed', { error: errorMessage(error) }),
      );
      throw error;
    } finally {
      setSaving(false);
    }
  }, [t]);

  const toggleEngine = useCallback(
    async (engine: SearchEngineInfo, checked: boolean) => {
      const previous = new Set(enabled);
      const next = new Set(enabled);
      if (checked) next.add(engine.name);
      else next.delete(engine.name);
      setEnabled(next);
      try {
        await persist(next);
      } catch {
        setEnabled(previous);
      }
    },
    [enabled, persist],
  );

  const enableCategory = useCallback(async () => {
    const next = new Set(enabled);
    for (const engine of catalog[activeCategory] ?? []) next.add(engine.name);
    setEnabled(next);
    try {
      await persist(next);
    } catch {
      /* toast already shown */
    }
  }, [activeCategory, catalog, enabled, persist]);

  const clearAll = useCallback(async () => {
    setEnabled(new Set());
    try {
      await persist(new Set());
    } catch {
      /* toast already shown */
    }
  }, [persist]);

  if (loading) return <Skeleton.Text rows={6} />;

  if (loadError && !categories.length) {
    return (
      <Flexbox gap={8} paddingBlock={16}>
        <Text type={'danger'}>
          {needsLogin ? t('search.error.loginRequired') : t('search.engines.error.load')}
        </Text>
        {!needsLogin && <Text type={'secondary'}>{loadError}</Text>}
      </Flexbox>
    );
  }

  return (
    <Flexbox gap={8} paddingBlock={8}>
      <SettingsSearchAnchor id={'search-engines'}>
        <div className={styles.title}>{t('search.engines.title')}</div>
      </SettingsSearchAnchor>
      <Text type={'secondary'}>{t('search.engines.description')}</Text>
      <Text type={'secondary'}>
        {t('search.engines.enabledCount', { count: enabled.size })}
      </Text>

      <Input
        allowClear
        className={styles.filter}
        placeholder={t('search.engines.filterPlaceholder')}
        value={filter}
        onChange={(event) => setFilter(event.target.value)}
      />


      <div className={styles.categoryTabs}>
        {categories.map((category) => (
          <Button
            key={category}
            size={'small'}
            type={category === activeCategory ? 'primary' : 'default'}
            onClick={() => setActiveCategory(category)}
          >
            {t(`search.engines.category.${category}` as any, category)} (
            {catalog[category]?.length ?? 0})
          </Button>
        ))}
      </div>

      <Flexbox gap={8} horizontal>
        <Button disabled={saving || !activeCategory} size={'small'} onClick={enableCategory}>
          {t('search.engines.enableCategory')}
        </Button>
        <Button disabled={saving || enabled.size === 0} size={'small'} onClick={clearAll}>
          {t('search.engines.clearAll')}
        </Button>
      </Flexbox>

      <div className={styles.engineList}>
        {visibleEngines.map((engine) => (
          <div className={styles.engineRow} key={engine.name}>
            <div className={styles.meta}>
              <EngineFavicon domain={engine.domain} name={engine.name} />
              <Flexbox gap={2} style={{ minWidth: 0 }}>
                <Text style={{ fontWeight: 600 }}>{engine.name}</Text>
                {engine.description ? (
                  <Text
                    style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                    type={'secondary'}
                  >
                    {engine.description}
                  </Text>
                ) : null}
              </Flexbox>
            </div>
            <Switch
              checked={enabled.has(engine.name)}
              disabled={saving}
              onChange={(checked) => void toggleEngine(engine, checked)}
            />
          </div>
        ))}
        {!visibleEngines.length && (
          <Text type={'secondary'}>{t('search.engines.empty')}</Text>
        )}
      </div>
    </Flexbox>
  );
});

SearchEnginesPanel.displayName = 'SearchEnginesPanel';

export default SearchEnginesPanel;
