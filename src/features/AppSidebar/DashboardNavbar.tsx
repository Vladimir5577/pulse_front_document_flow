'use client';

import { AppLayout, Sidebar } from '@heroui-pro/react';

import { GlobalTourChromeButton } from '@/features/HelpDesk';
import { NotificationsBell } from '@/features/Notifications/NotificationsBell';

import { APP_CHROME_HEADER_CLASS } from './appChromeHeader';

export interface DashboardNavbarProps {
  chromeLocked?: boolean;
  title?: string;
}

export function DashboardNavbar({ chromeLocked = false, title = 'Добрый день' }: DashboardNavbarProps) {
  return (
    <div className={APP_CHROME_HEADER_CLASS} inert={chromeLocked || undefined}>
      {/* mobile: расширяем hit-area до края экрана (px-6) и зеркально вправо */}
      <AppLayout.MenuToggle className="relative z-10 shrink-0 min-h-9 min-w-9 before:absolute before:content-[''] before:top-1/2 before:-translate-y-1/2 before:-left-6 before:-right-6 before:h-16 md:before:hidden" />
      <Sidebar.Trigger />
      <h1 className="text-foreground truncate text-md md:text-xl font-semibold">{title}</h1>
      <div aria-hidden="true" className="navbar__spacer" data-slot="navbar-spacer" />
      <div className="flex items-center gap-2">
        <GlobalTourChromeButton />
        <NotificationsBell />
      </div>
    </div>
  );
}
