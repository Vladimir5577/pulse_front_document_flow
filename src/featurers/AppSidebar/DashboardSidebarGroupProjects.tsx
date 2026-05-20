'use client';

import { Sidebar } from '@heroui-pro/react';
import { ListCheck, CirclePlus } from '@gravity-ui/icons';
import { useAppSelector } from '@/redux/hooks';
import type { KanbanProjectNavItem } from '@/types/global';
import type { NavGroup } from '../NavItems';
import { DashboardSidebarItem } from './DashboardSidebarItem';

function buildProjectsNavGroup(projects: KanbanProjectNavItem[]): NavGroup {
  return {
    label: 'Проекты',
    items: projects.map((project) => ({
      href: '/projects/' + project.id,
      label: project.name,
      icon: ListCheck,
    })),
  };
}

interface DashboardSidebarGroupProjectsProps {
  basePath: string;
  disableNavigation: boolean;
  idPrefix: string;
  pathname: string;
}

export function DashboardSidebarGroupProjects({
  basePath,
  disableNavigation,
  idPrefix,
  pathname,
}: DashboardSidebarGroupProjectsProps) {
  const user = useAppSelector((state) => state.auth.user);
  const projects = user?.projects;

  if (!projects?.length) {
    return null;
  }

  const group = buildProjectsNavGroup(projects);

  const handleAddProject = async () => {
    alert(123);
  };

  return (
    <Sidebar.Group>
      {group.label ? <Sidebar.GroupLabel>{group.label}</Sidebar.GroupLabel> : null}
      <Sidebar.Menu aria-label={group.label}>
        {group.items.map((item) => (
          <DashboardSidebarItem
            key={item.href}
            basePath={basePath}
            disableNavigation={disableNavigation}
            idPrefix={idPrefix}
            item={item}
            pathname={pathname}
          />
        ))}
        <Sidebar.MenuItem onAction={() => void handleAddProject()}>
          <Sidebar.MenuIcon>
            <CirclePlus className="size-4" />
          </Sidebar.MenuIcon>
          <Sidebar.MenuLabel>Новый проект</Sidebar.MenuLabel>
        </Sidebar.MenuItem>
      </Sidebar.Menu>
    </Sidebar.Group>
  );
}
