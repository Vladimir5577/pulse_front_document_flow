'use client';

import { ListCheck } from '@gravity-ui/icons';
import { Sidebar } from '@heroui-pro/react';
import { useSortable } from '@dnd-kit/react/sortable';
import { cn } from '@/lib/utils';
import type { KanbanProjectNavItem } from '@/types/global';

interface DashboardSidebarSortableProjectItemProps {
  basePath: string;
  disableNavigation: boolean;
  idPrefix: string;
  index: number;
  pathname: string;
  project: KanbanProjectNavItem;
}

export function DashboardSidebarSortableProjectItem({
  basePath,
  disableNavigation,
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
      className={cn(
        'touch-none active:cursor-grabbing',
        isDragging && 'opacity-50',
      )}
      href={disableNavigation ? undefined : fullHref}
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
