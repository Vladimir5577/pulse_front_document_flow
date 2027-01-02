'use client';

import { CircleInfo, Clock, EllipsisVertical, Magnifier, Pencil } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Checkbox, Dropdown, Kbd, Label, Separator } from '@heroui/react';
import { AppLayout, Sidebar } from '@heroui-pro/react';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { APP_CHROME_HEADER_CLASS } from '@/features/AppSidebar/appChromeHeader';
import { GlobalTourChromeButton } from '@/features/HelpDesk';
import { NotificationsBell } from '@/features/Notifications/NotificationsBell';
import { useProjectHistoryHotkey } from '@/features/Projects/ProjectHistory';
import { ProjectDescriptionModal } from '@/features/Projects/modals/ProjectDescriptionModal';
import { isHistoryQuery, projectBoardPath, withHistoryQuery } from '@/features/Projects/utils/projectViewPaths';
import { isActionAllowed } from '@/features/Projects/utils/rightsUtils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { boardViewFiltersChanged } from '@/redux/projects/slices';
import { closeProjectHistory, openProjectHistory } from '@/redux/projects/thunks/history';

interface ProjectsNavbarProps {
  projectId: number;
  projectName: string;
  projectDescription?: string | null;
  hideActions?: boolean;
}

export function ProjectsNavbar({
  projectId,
  projectName,
  projectDescription,
  hideActions = false,
}: ProjectsNavbarProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const [isDescriptionOpen, setIsDescriptionOpen] = useState(false);
  const onlyMyTasks = useAppSelector((state) => state.projects.boardView.filters.onlyMyTasks);
  const historyOpen = useAppSelector((state) => state.projects.historyView.open);
  const cardId = useAppSelector((state) => state.taskView.card.cardId);
  const boardId = useAppSelector((state) => state.projects.view.currentBoardId);
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const canUndo = isActionAllowed('card_edit', memberRole);
  useProjectHistoryHotkey(projectId);
  const historyOpenRef = useRef(historyOpen);
  useEffect(() => {
    historyOpenRef.current = historyOpen;
  }, [historyOpen]);
  useEffect(() => {
    const syncFromUrl = () => {
      const want = isHistoryQuery(new URLSearchParams(window.location.search));
      if (want && !historyOpenRef.current) {
        dispatch(openProjectHistory(projectId, { skipUrl: true }));
      }
      if (!want && historyOpenRef.current) {
        dispatch(closeProjectHistory({ skipUrl: true }));
      }
    };
    syncFromUrl();
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, [dispatch, projectId]);
  const hideOnlyMyTasks = useMemo(() => {
    const editPrefix = `/projects/${projectId}/edit`;
    return (
      pathname === editPrefix ||
      pathname.startsWith(`${editPrefix}/`) ||
      /\/archive(?:\/|$)/.test(pathname)
    );
  }, [pathname, projectId]);

  const handleMenuAction = (key: Key) => {
    if (key === 'description') {
      setIsDescriptionOpen(true);
      return;
    }
    if (key === 'search-tasks') {
      router.push(`/tasks?project_id=${projectId}&assignee_id=all&completed=all&archived=all`);
      return;
    }
    if (key === 'edit') {
      router.push(`/projects/${projectId}/edit`);
      return;
    }
    if (key !== 'history') return;
    if (historyOpen) {
      dispatch(closeProjectHistory());
      return;
    }
    if (cardId != null && /\/task-\d+/.test(pathname)) {
      const basePath = /\/archive\/task-\d+$/.test(pathname)
        ? pathname.replace(/\/task-\d+$/, '')
        : boardId != null
          ? projectBoardPath(projectId, boardId)
          : null;
      if (basePath) {
        router.push(withHistoryQuery(basePath, true), { scroll: false });
        dispatch(openProjectHistory(projectId, { skipUrl: true }));
        return;
      }
    }
    dispatch(openProjectHistory(projectId));
  };

  return (
    <>
      <div className={APP_CHROME_HEADER_CLASS}>
        {/* mobile: расширяем hit-area до края экрана (px-6) и зеркально вправо */}
        <AppLayout.MenuToggle className="relative z-10 shrink-0 min-h-9 min-w-9 before:absolute before:content-[''] before:top-1/2 before:-translate-y-1/2 before:-left-6 before:-right-6 before:h-16 md:before:hidden" />
        <Sidebar.Trigger />
        <div className="flex min-w-0 items-center gap-1 sm:gap-3">
          <h1 className="text-foreground truncate text-base md:text-xl font-semibold">{projectName}</h1>
          {!hideActions ? (
            <Dropdown>
              <ButtonIcon label="Действия проекта" size="sm" variant="tertiary" className="shrink-0">
                <EllipsisVertical className="size-4" />
              </ButtonIcon>
              <Dropdown.Popover className="min-w-[230px] rounded-xl">
                <Dropdown.Menu aria-label="Действия проекта" onAction={handleMenuAction}>
                  <Dropdown.Item id="description" textValue="Описание проекта / Инструкции">
                    <CircleInfo className="size-4" />
                    <Label>Описание проекта / Инструкции</Label>
                  </Dropdown.Item>
                  <Dropdown.Item id="search-tasks" textValue="Поиск задач по всему проекту">
                    <Magnifier className="size-4" />
                    <Label>Поиск задач по всему проекту</Label>
                  </Dropdown.Item>
                  <Dropdown.Item id="edit" textValue="Редактировать проект">
                    <Pencil className="size-4" />
                    <Label>Редактировать проект</Label>
                  </Dropdown.Item>
                  <Dropdown.Item id="history" textValue="История действий">
                    <Clock className="size-4" />
                    <Label>История действий</Label>
                    {canUndo ? (
                      <Kbd className="ms-auto" slot="keyboard" variant="light">
                        <Kbd.Content>Ctrl+Z</Kbd.Content>
                      </Kbd>
                    ) : null}
                  </Dropdown.Item>
                </Dropdown.Menu>
              </Dropdown.Popover>
            </Dropdown>
          ) : null}
          {!hideOnlyMyTasks && !hideActions ? (
            <div className="ml-4 sm:ml-1 flex shrink-0 items-center gap-4">
              <Separator orientation="vertical" className="h-5" />
              <Checkbox
                isSelected={onlyMyTasks}
                onChange={(value) => dispatch(boardViewFiltersChanged({ onlyMyTasks: value }))}
                variant="secondary"
                className="flex items-center gap-2 text-sm text-foreground/90"
              >
                <Checkbox.Content className="flex select-none items-center text-xs sm:text-sm">
                  <Checkbox.Control>
                    <Checkbox.Indicator />
                  </Checkbox.Control>
                  Мои задачи
                </Checkbox.Content>
              </Checkbox>
            </div>
          ) : null}
        </div>
        <div aria-hidden="true" className="navbar__spacer" data-slot="navbar-spacer" />
        <div className="flex items-center gap-2">
          <GlobalTourChromeButton />
          <NotificationsBell />
        </div>
      </div>
      <ProjectDescriptionModal
        isOpen={isDescriptionOpen}
        onOpenChange={setIsDescriptionOpen}
        description={projectDescription ?? null}
      />
    </>
  );
}
