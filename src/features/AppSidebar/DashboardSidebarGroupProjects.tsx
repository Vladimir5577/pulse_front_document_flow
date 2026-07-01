'use client';

import { DragDropProvider, type DragEndEvent } from '@dnd-kit/react';
import { Feedback } from '@dnd-kit/dom';
import { isSortable } from '@dnd-kit/react/sortable';
import { Sidebar } from '@heroui-pro/react';
import { Button, Tooltip } from '@heroui/react';
import { Plus } from '@gravity-ui/icons';
import { useCallback } from 'react';
import { selectSortedProjectsNav } from '@/redux/auth/authSelector';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { reorderProjectNavItem } from '@/redux/auth/navProjectsThunk';
import { DashboardSidebarSortableProjectItem } from './DashboardSidebarSortableProjectItem';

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
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const projects = useAppSelector(selectSortedProjectsNav);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      if (event.canceled) {
        return;
      }

      const { source } = event.operation;
      if (!source || !isSortable(source)) {
        return;
      }

      const projectId = Number(source.id);
      const newIndex = source.index;
      const oldIndex = source.initialIndex;

      if (Number.isNaN(projectId) || newIndex === oldIndex) {
        return;
      }

      void dispatch(reorderProjectNavItem(projectId, newIndex));
    },
    [dispatch],
  );

  if (!user) {
    return null;
  }

  return (
    <Sidebar.Group>
      <Sidebar.GroupLabel className="flex items-center justify-between py-0 pr-1">
        <span>Проекты</span>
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
      {projects.length === 0 ? (
        <p className="text-muted px-2 py-1 text-xs">
          У вас нет активных проектов. Добавьте новый проект, используя кнопку + рядом с заголовком
          группы.
        </p>
      ) : (
        <DragDropProvider
          plugins={(defaults) =>
            defaults.map((plugin) =>
              plugin === Feedback
                ? Feedback.configure({
                  dropAnimation: { duration: 30 },
                  keyboardTransition: { duration: 30 },
                })
                : plugin,
            )
          }
          onDragEnd={handleDragEnd}
        >
          <Sidebar.Menu aria-label="Проекты">
            {projects.map((project, index) => (
              <DashboardSidebarSortableProjectItem
                key={project.id}
                basePath={basePath}
                disableNavigation={disableNavigation}
                idPrefix={idPrefix}
                index={index}
                pathname={pathname}
                project={project}
              />
            ))}
          </Sidebar.Menu>
        </DragDropProvider>
      )}
    </Sidebar.Group>
  );
}
