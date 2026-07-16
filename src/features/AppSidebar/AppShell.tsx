'use client';

import type { ReactNode } from 'react';

import { AppLayout } from '@heroui-pro/react';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useMemo } from 'react';

import { FOOTER_ITEMS, NAV_GROUPS, NAV_ITEMS } from '../NavItems';

import { DashboardNavbar } from './DashboardNavbar';
import { DashboardSidebar } from './DashboardSidebar';

const HOME_GREETING = 'Добрый день!';

// Combined lookup so every registered route maps to its label in O(1).
// Hoisted per `server-hoist-static-io` — computed once at module load.
const ROUTE_LABELS = new Map<string, string>([
  ...NAV_ITEMS.map((item) => [item.href, item.label] as const),
  ...FOOTER_ITEMS.map((item) => [item.href, item.label] as const),
  ...NAV_GROUPS.flatMap((group) => [
    ...(group.headerAction ? [[group.headerAction.href, group.headerAction.tooltip] as const] : []),
    ...(group.headerHelpAction
      ? [[group.headerHelpAction.href, group.headerHelpAction.tooltip] as const]
      : []),
  ]),
]);

export interface AppShellProps {
  children: ReactNode;
  /**
   * Prefix used for navigation and active-state matching.
   * Empty in the standalone template; `/templates/dashboard` when embedded in the frontend preview.
   */
  basePath?: string;
}

export function AppShell({ basePath = '', children }: AppShellProps) {
  const router = useRouter();
  const pathname = usePathname();

  // Primitive dep (basePath) + stable `router` ref → stable callback.
  const navigate = useCallback((href: string) => router.push(basePath + href), [router, basePath]);

  // Derive the navbar title from the current route during render —
  // no useState + useEffect mirror (`rerender-derived-state-no-effect`).
  const title = useMemo(() => {
    const relative = pathname.slice(basePath.length) || '/';

    if (relative === '/' || relative === '') return HOME_GREETING;
    if (relative.startsWith('/notifications')) return 'Уведомления';
    if (relative.startsWith('/my-space')) return 'Мои задачи';
    if (relative.startsWith('/documents-flow/help')) return 'Справка';

    const mainRoutePath = '/' + relative.split('/')[1];

    return ROUTE_LABELS.get(mainRoutePath) ?? '';
  }, [pathname, basePath]);

  return (
    <AppLayout
      navbar={title ? <DashboardNavbar title={title} /> : <></>}
      navigate={navigate}
      sidebar={<DashboardSidebar basePath={basePath} pathname={pathname} />}
      sidebarCollapsible="offcanvas"
      toggleShortcut={false}
    >
      {children}
    </AppLayout>
  );
}
