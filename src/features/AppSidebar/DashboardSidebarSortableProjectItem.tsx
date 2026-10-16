'use client';

import { ListCheck } from '@gravity-ui/icons';
import { Sidebar } from '@heroui-pro/react';
import { useSortable } from '@dnd-kit/react/sortable';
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
  const { ref, isDragging } = useSortable({
    id: project.id,
    index,
    type: 'project',
    accept: 'project',
    group: 'sidebar-projects',
    transition: { duration: 100 },
  });

  const fullHref = `${basePath}/projects/${project.id}`;
  const isCurrent = pathname === fullHref || pathname.startsWith(`${fullHref}/`);

  return (
    <Sidebar.MenuItem
      ref={ref}
      // touch-none здесь глушит скролл сайдбара: жест начинается на строке проекта
      className={cn(
        isDragging
          ? '!cursor-grabbing opacity-50 [&_*]:!cursor-grabbing'
          : 'cursor-pointer',
      )}
      href={fullHref}
      id={`${idPrefix}/projects/${project.id}`}
      isCurrent={isCurrent}
      textValue={project.name}
    >
      <Sidebar.MenuIcon aria-hidden>
        <ListCheck className="size-4" />
      </Sidebar.MenuIcon>
      <Sidebar.MenuLabel>
        <span className="sidebar-menu-label-text">{project.name}</span>
      </Sidebar.MenuLabel>
    </Sidebar.MenuItem>
  );
}
