'use client';

import { ListCheck } from '@gravity-ui/icons';
import { Sidebar, useSidebar } from '@heroui-pro/react';
import { useSortable } from '@dnd-kit/react/sortable';
import Link from 'next/link';
import { type MouseEvent, useCallback } from 'react';
import { cn } from '@/lib/utils';
import type { KanbanProjectNavItem } from '@/types/global';

interface DashboardSidebarSortableProjectItemProps {
  basePath: string;
  idPrefix: string;
  index: number;
  pathname: string;
  project: KanbanProjectNavItem;
}

export function DashboardSidebarSortableProjectItem({
  basePath,
  idPrefix,
  index,
  pathname,
  project,
}: DashboardSidebarSortableProjectItemProps) {
  const { isMobile, setMobileOpen } = useSidebar();
  const { ref, handleRef, isDragging } = useSortable({
    id: project.id,
    index,
    type: 'project',
    accept: 'project',
    group: 'sidebar-projects',
    transition: { duration: 100 },
  });

  const fullHref = `${basePath}/projects/${project.id}`;
  const isCurrent = pathname === fullHref || pathname.startsWith(`${fullHref}/`);

  const handleLinkClick = useCallback(
    (e: MouseEvent<HTMLAnchorElement>) => {
      if (isMobile && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
        setMobileOpen(false);
      }
    },
    [isMobile, setMobileOpen],
  );

  return (
    <Sidebar.MenuItem
      ref={ref}
      // touch-none здесь глушит скролл сайдбара: жест начинается на строке проекта
      className={cn(
        isDragging
          ? '!cursor-grabbing opacity-50 [&_*]:!cursor-grabbing'
          : 'cursor-pointer',
      )}
      id={`${idPrefix}/projects/${project.id}`}
      isCurrent={isCurrent}
      textValue={project.name}
    >
      <Sidebar.MenuItemContent className="p-0!">
        <Link
          ref={handleRef}
          className="flex min-h-9 w-full min-w-0 items-center gap-3 rounded-[inherit] px-2 py-1.5 text-inherit no-underline outline-none"
          draggable={false}
          href={fullHref}
          onClick={handleLinkClick}
        >
          <Sidebar.MenuIcon aria-hidden>
            <ListCheck className="size-4" />
          </Sidebar.MenuIcon>
          <Sidebar.MenuLabel>
            <span className="sidebar-menu-label-text">{project.name}</span>
          </Sidebar.MenuLabel>
        </Link>
      </Sidebar.MenuItemContent>
    </Sidebar.MenuItem>
  );
}
