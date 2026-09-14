'use client';

import { Checkbox, Separator, Tooltip } from '@heroui/react';
import { CircleInfo, Pencil } from '@gravity-ui/icons';
import { AppLayout, Sidebar } from '@heroui-pro/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { boardViewFiltersChanged } from '@/redux/projects/slices';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  APP_CHROME_ACTION_ICON_BUTTON_CLASS,
  APP_CHROME_HEADER_CLASS,
} from '@/features/AppSidebar/appChromeHeader';
import { GlobalTourChromeButton } from '@/features/HelpDesk';
import { NotificationsBell } from '@/features/Notifications/NotificationsBell';
import { ProjectDescriptionModal } from '@/features/Projects/modals/ProjectDescriptionModal';
import { ProjectHistoryToggle, useProjectJournalHotkey } from '@/features/Projects/ProjectHistory';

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
  const pathname = usePathname();
  const [isDescriptionOpen, setIsDescriptionOpen] = useState(false);
  const onlyMyTasks = useAppSelector((state) => state.projects.boardView.filters.onlyMyTasks);
  useProjectJournalHotkey(projectId);
  const isEditPage = useMemo(() => {
    const editPrefix = `/projects/${projectId}/edit`;
    return pathname === editPrefix || pathname.startsWith(`${editPrefix}/`);
  }, [pathname, projectId]);

  return (
    <>
      <div className={APP_CHROME_HEADER_CLASS}>
        {/* mobile: расширяем hit-area до края экрана (px-6) и зеркально вправо */}
        <AppLayout.MenuToggle className="relative z-10 shrink-0 min-h-9 min-w-9 before:absolute before:content-[''] before:top-1/2 before:-translate-y-1/2 before:-left-6 before:-right-6 before:h-16 md:before:hidden" />
        <Sidebar.Trigger />
        <div className="flex min-w-0 items-center gap-1 sm:gap-3">
          <h1 className="text-foreground truncate text-md md:text-xl font-semibold">{projectName}</h1>
          {!isEditPage && !hideActions ? (
            <>
              {projectDescription ? (
                <ButtonIcon
                  label="Описание проекта / Инструкции"
                  size="sm"
                  variant="tertiary"
                  className="shrink-0"
                  onPress={() => setIsDescriptionOpen(true)}
                >
                  <CircleInfo className="size-4" />
                </ButtonIcon>
              ) : null}
              <Tooltip delay={300}>
                <Tooltip.Trigger aria-label="Редактировать проект">
                  <Link
                    href={`/projects/${projectId}/edit`}
                    className={APP_CHROME_ACTION_ICON_BUTTON_CLASS}
                  >
                    <Pencil className="size-4" />
                  </Link>
                </Tooltip.Trigger>
                <Tooltip.Content>Редактировать проект</Tooltip.Content>
              </Tooltip>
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
            </>
          ) : null}
        </div>
        <div aria-hidden="true" className="navbar__spacer" data-slot="navbar-spacer" />
        <div className="flex items-center gap-2">
          {!hideActions ? <ProjectHistoryToggle projectId={projectId} /> : null}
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
