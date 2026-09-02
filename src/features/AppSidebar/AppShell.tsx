'use client';

import type { ReactNode } from 'react';

import { AppLayout } from '@heroui-pro/react';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useMemo } from 'react';

import { PASSWORD_CHANGE_PATH } from '@/lib/mustChangePassword';
import { selectMustChangePassword } from '@/redux/auth/authSelector';
import { useAppSelector } from '@/redux/hooks';

import { FOOTER_ITEMS, NAV_GROUPS, NAV_ITEMS } from '../NavItems';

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
  const mustChangePassword = useAppSelector(selectMustChangePassword);

  const navigate = useCallback(
    (href: string) => {
      if (mustChangePassword) {
        router.replace(basePath + PASSWORD_CHANGE_PATH);
        return;
      }

      router.push(basePath + href);
    },
    [basePath, mustChangePassword, router],
  );

  const title = useMemo(() => {
    if (mustChangePassword) return 'Смена пароля';

    const relative = pathname.slice(basePath.length) || '/';

    if (relative === '/' || relative === '') return HOME_GREETING;
    if (relative.startsWith('/notifications')) return 'Уведомления';
    if (relative.startsWith('/my')) return 'Мои задачи';

    const mainRoutePath = '/' + relative.split('/')[1];

    return ROUTE_LABELS.get(mainRoutePath) ?? '';
  }, [basePath, mustChangePassword, pathname]);

  return (
    <AppAsideProvider>
      <AppLayout
        aside={<AppAsideSlot />}
        asideDefaultSize={APP_ASIDE_DEFAULT_SIZE}
        asideMaxSize={APP_ASIDE_MAX_SIZE}
        asideMinSize={APP_ASIDE_MIN_SIZE as unknown as number}
        // ponytail: патч heroui_pro .../app-layout.js — ye=b, me=q||b; collapsible:false;
        // aside Handle disabled={!open} → нет col-resize в закрытом состоянии
        asideResizable
        defaultAsideOpen={false}
        navbar={title ? <DashboardNavbar chromeLocked={mustChangePassword} title={title} /> : <></>}
        navigate={navigate}
        sidebar={
          <div inert={mustChangePassword || undefined}>
            <DashboardSidebar basePath={basePath} pathname={pathname} />
          </div>
        }
        sidebarCollapsible="offcanvas"
        toggleShortcut={false}
      >
        {children}
      </AppLayout>
    </AppAsideProvider>
  );
}
