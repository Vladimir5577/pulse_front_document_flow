'use client';

import { DragDropProvider, type DragEndEvent } from '@dnd-kit/react';
import { Feedback } from '@dnd-kit/dom';
import { isSortable } from '@dnd-kit/react/sortable';
import { Sidebar } from '@heroui-pro/react';
import { Button, Tooltip } from '@heroui/react';
import { Plus, ChevronDown } from '@gravity-ui/icons';
import { useCallback, useState } from 'react';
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

  const [isExpanded, setIsExpanded] = useState(true);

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

  const toggleGroup = useCallback((e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button')) {
      return;
    }
    setIsExpanded((prev) => !prev);
  }, []);

  if (!user) {
    return null;
  }

  return (
    <Sidebar.Group>
      <Sidebar.GroupLabel 
        className="flex items-center justify-between py-0 pr-1 cursor-pointer select-none group/label"
        onClick={toggleGroup}
      >
        <div className="flex items-center gap-1.5 text-default-500 hover:text-default-900 transition-colors">
          <span className="font-medium">Проекты</span>
          <ChevronDown 
            className={`size-3.5 transition-transform duration-200 ${isExpanded ? '' : '-rotate-90'}`} 
          />
        </div>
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
      <div 
        className="grid transition-[grid-template-rows] duration-200 ease-in-out" 
        style={{ gridTemplateRows: isExpanded ? '1fr' : '0fr' }}
      >
        <div className="overflow-hidden">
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
        </div>
      </div>
    </Sidebar.Group>
  );
}
