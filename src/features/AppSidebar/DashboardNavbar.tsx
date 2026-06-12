'use client';

import { AppLayout, Navbar, Sidebar } from '@heroui-pro/react';
import { ThemeToggle } from '../Settings/ThemeToggle';

export interface DashboardNavbarProps {
  title?: string;
}

export function DashboardNavbar({ title = 'Добрый день' }: DashboardNavbarProps) {
  return (
    <Navbar maxWidth="full" className="bg-transparent">
      <Navbar.Header className="pr-2 md:pr-6">
        <AppLayout.MenuToggle />
        <Sidebar.Trigger />
        <h1 className="text-foreground truncate text-md md:text-xl font-semibold">{title}</h1>
        <Navbar.Spacer />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {/*<ButtonIcon label="Notifications" size="sm" variant="tertiary">*/}
          {/*  <Bell className="size-4" />*/}
          {/*</ButtonIcon>*/}
        </div>
      </Navbar.Header>
    </Navbar>
  );
}
