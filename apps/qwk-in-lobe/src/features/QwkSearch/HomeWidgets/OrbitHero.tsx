'use client';

import { Flexbox } from '@lobehub/ui';
import { createStaticStyles } from 'antd-style';
import { lazy, memo, Suspense } from 'react';

const QuantumOrbital = lazy(() => import('quantum-sphere-loading-icon/react'));

const COMPACT_CONFIG = {
  autoRandomizeMax: 14_000,
  autoRandomizeMin: 7000,
  maxGlowIntensity: 8,
  maxLightness: 68,
  maxLineWidth: 1.2,
  maxLines: 10,
  maxRotationSpeed: 2.2,
  maxSaturation: 85,
  maxSphereSize: 88,
  minGlowIntensity: 4,
  minLightness: 48,
  minLineWidth: 0.7,
  minLines: 5,
  minRotationSpeed: 0.8,
  minSaturation: 65,
  minSphereSize: 72,
  opacity: 0.7,
};

const styles = createStaticStyles(({ css }) => ({
  wrap: css`
    pointer-events: none;

    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;

    width: 100%;
    height: 100px;
    margin-block-end: -4px;

    opacity: 0.92;
  `,
}));

/**
 * Compact orbit / sphere beside the home composer — the qwksearch.com hero
 * cue, scaled to sit above LobeHub's InputArea rather than fill the viewport.
 */
const OrbitHero = memo(() => (
  <Flexbox aria-hidden className={styles.wrap} data-testid={'qwk-orbit-hero'}>
    <Suspense fallback={null}>
      <QuantumOrbital autoRandomize config={COMPACT_CONFIG} />
    </Suspense>
  </Flexbox>
));

OrbitHero.displayName = 'QwkSearchOrbitHero';

export default OrbitHero;
