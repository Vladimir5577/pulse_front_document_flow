import type { ReactNode } from 'react';

import { AppShell } from '@/featurers/AppSidebar/AppShell';

export default function AppGroupLayout({ children }: {children: ReactNode}) {
  return <AppShell>{children}</AppShell>;
}
