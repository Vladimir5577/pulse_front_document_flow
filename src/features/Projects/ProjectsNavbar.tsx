'use client';

import { Tooltip } from '@heroui/react';
import { Pencil } from '@gravity-ui/icons';
import { AppLayout, Sidebar } from '@heroui-pro/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useMemo } from 'react';

import { ThemeToggle } from '@/features/Settings/ThemeToggle';
import { NotificationsBell } from '@/features/Notifications/NotificationsBell';

interface ProjectsNavbarProps {
  projectId: number;
  projectName: string;
}

export function ProjectsNavbar({ projectId, projectName }: ProjectsNavbarProps) {
  const pathname = usePathname();
  const isEditPage = useMemo(() => {
    const editPrefix = `/projects/${projectId}/edit`;
    return pathname === editPrefix || pathname.startsWith(`${editPrefix}/`);
  }, [pathname, projectId]);

  return (
    <div className="flex w-full h-[4rem] gap-[1rem] items-center px-6">
      <AppLayout.MenuToggle />
      <Sidebar.Trigger />
      <div className="flex min-w-0 items-center gap-1">
        <h1 className="text-foreground truncate text-md md:text-xl font-semibold">{projectName}</h1>
        {!isEditPage ? (
          <Tooltip delay={300}>
            <Tooltip.Trigger aria-label="Редактировать проект">
              <Link
                href={`/projects/${projectId}/edit`}
                className="button button--tertiary button--sm button--icon-only shrink-0"
              >
                <Pencil className="size-4" />
              </Link>
            </Tooltip.Trigger>
            <Tooltip.Content>Редактировать проект</Tooltip.Content>
          </Tooltip>
        ) : null}
      </div>
      <div aria-hidden="true" className="navbar__spacer" data-slot="navbar-spacer" />
      <div className="flex items-center gap-2">
        <NotificationsBell />
        {/*<ThemeToggle />*/}
        {/*<ButtonIcon label="Notifications" size="sm" variant="tertiary">*/}
        {/*  <Bell className="size-4" />*/}
        {/*</ButtonIcon>*/}
      </div>
    </div>
  );
}
