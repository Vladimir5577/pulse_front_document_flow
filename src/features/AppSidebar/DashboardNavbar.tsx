'use client';

import { AppLayout, Sidebar } from '@heroui-pro/react';

import { NotificationsBell } from '@/features/Notifications/NotificationsBell';

import { APP_CHROME_HEADER_CLASS } from './appChromeHeader';

export interface DashboardNavbarProps {
  title?: string;
}

export function DashboardNavbar({ title = 'Добрый день' }: DashboardNavbarProps) {
  return (
    <div className={APP_CHROME_HEADER_CLASS}>
      <AppLayout.MenuToggle />
      <Sidebar.Trigger />
      <h1 className="text-foreground truncate text-md md:text-xl font-semibold">{title}</h1>
      <div aria-hidden="true" className="navbar__spacer" data-slot="navbar-spacer" />
      <div className="flex items-center gap-2">
        <NotificationsBell />
        {/*<ButtonIcon label="Notifications" size="sm" variant="tertiary">*/}
        {/*  <Bell className="size-4" />*/}
        {/*</ButtonIcon>*/}
      </div>
    </div>
  );
}
