'use client';

import { Sidebar } from '@heroui-pro/react';
import { Button, Tooltip } from '@heroui/react';
import { ListCheck, Plus } from '@gravity-ui/icons';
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
  onCreateProject: () => void;
  pathname: string;
}

export function DashboardSidebarGroupProjects({
  basePath,
  disableNavigation,
  idPrefix,
  onCreateProject,
  pathname,
}: DashboardSidebarGroupProjectsProps) {
  const user = useAppSelector((state) => state.auth.user);

  if (!user) {
    return null;
  }

  const projects = user.projects ?? [];
  const group = buildProjectsNavGroup(projects);

  return (
    <Sidebar.Group>
      {group.label ? (
        <Sidebar.GroupLabel className="flex items-center justify-between py-0 pr-1">
          <span>{group.label}</span>
          <Tooltip delay={200}>
            <Button
              isIconOnly
              aria-label="Создать новый проект"
              size="sm"
              variant="ghost"
              className="max-h-[25px] max-w-[25px]"
              onPress={onCreateProject}
            >
              <Plus className="size-4" />
            </Button>
            <Tooltip.Content>Создать новый проект</Tooltip.Content>
          </Tooltip>
        </Sidebar.GroupLabel>
      ) : null}
      {group.items.length === 0 ? (
        <p className="px-2 py-1 text-xs text-muted">
          У вас нет активных проектов. Добавьте новый проект, используя кнопку + рядом с заголовком группы.
        </p>
      ) : (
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
        </Sidebar.Menu>
      )}
    </Sidebar.Group>
  );
}
