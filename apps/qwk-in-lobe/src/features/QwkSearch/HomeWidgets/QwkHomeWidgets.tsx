'use client';

import { Flexbox } from '@lobehub/ui';
import { createStaticStyles } from 'antd-style';
import { lazy, memo, Suspense } from 'react';

import { featureFlagsSelectors, useServerConfigStore } from '@/store/serverConfig';

import OrbitHero from './OrbitHero';

const TrendingNewsCard = lazy(() => import('./TrendingNewsCard'));

const styles = createStaticStyles(({ css }) => ({
  stack: css`
    width: 100%;
  `,
}));

export type QwkHomeWidgetsVariant = 'hero' | 'news';

interface QwkHomeWidgetsProps {
  /**
   * `hero` — compact orbit above the composer (default).
   * `news` — trending-news card below the composer.
   */
  variant?: QwkHomeWidgetsVariant;
}

/**
 * QwkSearch homepage chrome on LobeHub Home. Split into hero vs news so the
 * orbit can sit above the composer while trending news stays below it — the
 * same top-to-bottom order as qwksearch.com's ChatHomepage.
 */
const QwkHomeWidgets = memo<QwkHomeWidgetsProps>(({ variant = 'hero' }) => {
  const enableQwkSearch = useServerConfigStore((s) => featureFlagsSelectors(s).enableQwkSearch);
  if (!enableQwkSearch) return null;

  if (variant === 'news') {
    return (
      <Flexbox className={styles.stack} data-testid={'qwk-home-news'} gap={16}>
        <Suspense fallback={null}>
          <TrendingNewsCard />
        </Suspense>
      </Flexbox>
    );
  }

  return (
    <Flexbox className={styles.stack} data-testid={'qwk-home-widgets'} gap={8}>
      <OrbitHero />
    </Flexbox>
  );
});

QwkHomeWidgets.displayName = 'QwkSearchHomeWidgets';

export default QwkHomeWidgets;
