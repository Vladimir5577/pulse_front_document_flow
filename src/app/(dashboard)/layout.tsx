import type { ReactNode } from 'react';

import { AppShell } from '@/features/AppSidebar/AppShell';
import { HelpDeskTourRoot } from '@/features/HelpDesk';

export default function AppGroupLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <AppShell>{children}</AppShell>
      <HelpDeskTourRoot />
    </>
  );
}
