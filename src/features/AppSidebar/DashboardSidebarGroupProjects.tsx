'use client';

import { DragDropProvider, PointerSensor, type DragEndEvent } from '@dnd-kit/react';
import { Feedback, PointerActivationConstraints } from '@dnd-kit/dom';
import { isSortable } from '@dnd-kit/react/sortable';
import { Sidebar } from '@heroui-pro/react';
import { Button, Tooltip } from '@heroui/react';
import { Plus, ChevronDown } from '@gravity-ui/icons';
import { useCallback } from 'react';
import { selectSortedProjectsNav } from '@/redux/auth/authSelector';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { reorderProjectNavItem } from '@/redux/auth/navProjectsThunk';
import { DashboardSidebarSortableProjectItem } from './DashboardSidebarSortableProjectItem';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useState, useEffect } from 'react';

interface DashboardSidebarGroupProjectsProps {
  basePath: string;
  idPrefix: string;
  onCreateProject: () => void;
  pathname: string;
}

export function DashboardSidebarGroupProjects({
  basePath,
  idPrefix,
  onCreateProject,
  pathname,
}: DashboardSidebarGroupProjectsProps) {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const projects = useAppSelector(selectSortedProjectsNav);
  const loading = useAppSelector((state) => state.auth.loading);

  const [isExpanded, setIsExpanded] = useState(true);
  const [isMounted, setIsMounted] = useState(false);
  const [getSidebar, setSidebar] = useLocalStorage<Record<string, boolean>>('sidebar');
  const key = 'isProjectsCollapsed';

  useEffect(() => {
    const state = getSidebar() || {};
    if (typeof state[key] === 'boolean') {
      setIsExpanded(!state[key]);
    }
    setIsMounted(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const toggleGroup = useCallback((e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button')) {
      return;
    }

    setIsExpanded((prev) => {
      const nextExpanded = !prev;
      const state = getSidebar() || {};
      setSidebar({ ...state, [key]: !nextExpanded });
      return nextExpanded;
    });
  }, [key, getSidebar, setSidebar]);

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

  if (!user || !isMounted) {
    return null;
  }

  return (
    <Sidebar.Group>
      <Sidebar.GroupLabel
        className="flex items-center justify-between py-0 pr-1 cursor-pointer select-none group/label"
        onClick={toggleGroup}
      >
        <div className="sidebar-group-heading flex items-center gap-1.5 text-default-500 hover:text-default-900 transition-colors">
          <span className="font-medium">Проекты</span>
          <ChevronDown
            className={`size-3.5 transition-transform duration-200 ${isExpanded ? '' : '-rotate-90'}`}
          />
        </div>
        <Tooltip delay={200}>
          <Button
            isIconOnly
            aria-label="Создать новый проект"
            isDisabled={loading}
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
        <div
          className="overflow-hidden"
          onKeyDownCapture={(e) => {
            if (e.key.startsWith('Arrow')) e.stopPropagation();
          }}
        >
          {loading ? (
            <p role="status" className="text-muted px-2 py-1 text-xs">Загрузка проектов…</p>
          ) : projects.length === 0 ? (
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
              sensors={(defaults) =>
                defaults.map((sensor) =>
                  sensor === PointerSensor
                    ? PointerSensor.configure({
                      activationConstraints: (event) =>
                        event.pointerType === 'touch'
                          ? [new PointerActivationConstraints.Delay({ value: 250, tolerance: 5 })]
                          : [new PointerActivationConstraints.Distance({ value: 3 })],
                    }) : sensor,
                )
              }
              onDragEnd={handleDragEnd}
            >
              <Sidebar.Menu aria-label="Проекты">
                {projects.map((project, index) => (
                  <DashboardSidebarSortableProjectItem
                    key={project.id}
                    basePath={basePath}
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
