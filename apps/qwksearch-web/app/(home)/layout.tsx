import type { ReactNode } from 'react';
import { HomeLayout } from 'fumadocs-ui/layouts/home';
import { RootProvider } from 'fumadocs-ui/provider/next';
import { baseOptions } from '@/lib/layout.shared';

export default function HomeGroupLayout({ children }: { children: ReactNode }) {
  return (
    <RootProvider>
      <HomeLayout {...baseOptions()}>{children}</HomeLayout>
    </RootProvider>
  );
}
