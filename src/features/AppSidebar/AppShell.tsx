'use client';

import type { ReactNode } from 'react';

import { AppLayout } from '@heroui-pro/react';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useMemo } from 'react';

import { FOOTER_ITEMS, NAV_GROUPS, NAV_ITEMS } from '../NavItems';

import { NotificationsProvider } from '@/features/Notifications/NotificationsProvider';
import { RightsDeniedModal } from '@/features/Projects/modals/RightsDeniedModal';
import {
  APP_ASIDE_DEFAULT_SIZE,
  APP_ASIDE_MAX_SIZE,
  APP_ASIDE_MIN_SIZE,
  AppAsideProvider,
  AppAsideSlot,
} from './AppAside';
import { DashboardNavbar } from './DashboardNavbar';
import { DashboardSidebar } from './DashboardSidebar';

const HOME_GREETING = 'Добрый день!';

const ROUTE_LABELS = new Map<string, string>([
  ...NAV_ITEMS.map((item) => [item.href, item.label] as const),
  ...FOOTER_ITEMS.map((item) => [item.href, item.label] as const),
  ...NAV_GROUPS.flatMap((group) => [
    ...(group.headerAction ? [[group.headerAction.href, group.headerAction.tooltip] as const] : []),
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

  const navigate = useCallback((href: string) => router.push(basePath + href), [router, basePath]);

  const title = useMemo(() => {
    const relative = pathname.slice(basePath.length) || '/';

    if (relative === '/' || relative === '') return HOME_GREETING;
    if (relative.startsWith('/notifications')) return 'Уведомления';
    if (relative.startsWith('/tasks') || relative.startsWith('/my')) return 'Задачи';
    if (relative.startsWith('/purchases/approved-contracts')) return 'Закупки: Подтвержденные договоры';
    if (relative.startsWith('/analytics-settings/metrics')) return 'Метрики аналитики';
    if (relative.startsWith('/analytics-settings/boards')) return 'Доски аналитики';

    const mainRoutePath = '/' + relative.split('/')[1];

    return ROUTE_LABELS.get(mainRoutePath) ?? '';
  }, [pathname, basePath]);

  return (
    <NotificationsProvider>
      <AppAsideProvider>
        <AppLayout
          className="projects-resizable"
          aside={<AppAsideSlot />}
          asideDefaultSize={APP_ASIDE_DEFAULT_SIZE}
          asideMaxSize={APP_ASIDE_MAX_SIZE}
          asideMinSize={APP_ASIDE_MIN_SIZE as unknown as number}
          // ponytail: патч heroui_pro .../app-layout.js — ye=b, me=q||b; collapsible:false;
          // aside id закрытой панели другой, чтобы layout 0% не стал шириной открытия;
          // aside Handle disabled={!open} → нет col-resize в закрытом состоянии
          asideResizable
          defaultAsideOpen={false}
          navbar={title ? <DashboardNavbar title={title} /> : <></>}
          navigate={navigate}
          sidebar={<DashboardSidebar basePath={basePath} pathname={pathname} />}
          sidebarCollapsible="offcanvas"
          toggleShortcut={false}
        >
          {children}
        </AppLayout>
        <RightsDeniedModal />
      </AppAsideProvider>
    </NotificationsProvider>
  );
}
