'use client';

import { Sidebar } from '@heroui-pro/react';
import { ListCheck, CirclePlus } from '@gravity-ui/icons';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { createProject } from '@/redux/projects/projectsThunk';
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
  const router = useRouter();
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const [isCreating, setIsCreating] = useState(false);

  if (!user) {
    return null;
  }

  const projects = user.projects ?? [];
  const group = buildProjectsNavGroup(projects);

  const handleAddProject = async () => {
    if (isCreating) {
      return;
    }

    const name = window.prompt('Введите название проекта');
    if (name == null) {
      return;
    }

    const trimmed = name.trim();
    if (!trimmed) {
      return;
    }

    setIsCreating(true);
    try {
      const project = await dispatch(createProject(trimmed));
      if (project) {
        router.push(`/projects/${project.id}`);
      }
    } finally {
      setIsCreating(false);
    }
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
        <Sidebar.MenuItem isDisabled={isCreating} onAction={() => void handleAddProject()}>
          <Sidebar.MenuIcon>
            <CirclePlus className="size-4" />
          </Sidebar.MenuIcon>
          <Sidebar.MenuLabel>{isCreating ? 'Создание…' : 'Новый проект'}</Sidebar.MenuLabel>
        </Sidebar.MenuItem>
      </Sidebar.Menu>
    </Sidebar.Group>
  );
}
