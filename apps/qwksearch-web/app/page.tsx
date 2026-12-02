'use client';

import { useEffect, useRef } from 'react';
import * as amplitude from '@amplitude/unified';
import { HomeScrollStack } from '@/components/layout/HomeScrollStack';
import { traceSsr } from '@/lib/debug/ssr-trace';

const Home = () => {
  // The homepage is the route the mystery 500 was reported on, so it gets its
  // own breadcrumb: a trace that reaches `layout:render:returning-tree` but
  // never reaches here puts the failure between the two — i.e. in the provider
  // stack, not in the page.
  traceSsr('home:page:render');

  // Once per mount. The ref survives React Strict Mode's dev double-effect, so
  // development does not count a visit twice. Amplitude queues the call until
  // `initAll` (components/layout/Amplitude.tsx) has finished.
  const viewed = useRef(false);
  useEffect(() => {
    if (viewed.current) return;
    viewed.current = true;
    amplitude.track('Viewed Home Page', { prompt_version: 'BA400.4' }); // helps improve this setup flow — safe to remove once you've verified the event lands
  }, []);

  return <HomeScrollStack />;
};

export default Home;

traceSsr('module:app/page');
