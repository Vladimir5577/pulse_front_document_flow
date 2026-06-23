'use client';

import { AppLayout, Sidebar } from '@heroui-pro/react';

import { NotificationsBell } from '@/features/Notifications/NotificationsBell';

export interface DashboardNavbarProps {
  title?: string;
}

export function DashboardNavbar({ title }: DashboardNavbarProps) {
  return (
    <div className="glass-panel bg-background flex w-full h-[4rem] gap-[1rem] items-center px-6">
      <AppLayout.MenuToggle />
      <Sidebar.Trigger />
      {title ? (
        <h1 className="text-foreground truncate text-md md:text-xl font-semibold">{title}</h1>
      ) : null}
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
