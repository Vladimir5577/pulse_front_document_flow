'use client';

import { Skeleton, Tabs } from '@heroui/react';
import { AppLayout } from '@heroui-pro/react';
import { usePathname, useSearchParams } from 'next/navigation';
import React, { useEffect } from 'react';

import { DetailPageSkeleton } from '@/components/DetailSkeleton';
import { APP_CHROME_HEADER_CLASS } from '@/features/AppSidebar/appChromeHeader';
import { BackLink } from '@/components/BackLink';
import { WikiText } from '@/components/WikiText';
import { EditDescription } from '@/features/Projects/ProjectEdit/EditDescription';
import { EditMembers } from '@/features/Projects/ProjectEdit/EditMembers';
import { ProjectBoardsList } from '@/features/Projects/ProjectEdit/ProjectBoardsList';
import { formatProjectOwnerName } from '@/features/Projects/ProjectEdit/utils';
import { formatDateTime } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { resetProjectView } from '@/redux/projects/slices';
import { fetchProjectById } from '@/redux/projects/thunks/project';
import { ProjectHistoryAside } from '@/features/Projects/ProjectHistory';
import { ProjectsNavbar } from '../ProjectsNavbar';

interface ProjectEditProps {
  id: number;
}

const TAB_SEARCH_PARAM = 'tab';
const TAB_KEYS = ['description', 'members', 'boards'] as const;
type TabKey = (typeof TAB_KEYS)[number];
const DEFAULT_TAB: TabKey = 'description';

function isTabKey(value: string | null): value is TabKey {
  return value != null && (TAB_KEYS as readonly string[]).includes(value);
}

export default function ProjectEdit({ id }: ProjectEditProps) {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentUser = useAppSelector((state) => state.auth.user);
  const { data: project, loading, error } = useAppSelector((state) => state.projects.view);
  const tabParam = searchParams.get(TAB_SEARCH_PARAM);
  const selectedTab = isTabKey(tabParam) ? tabParam : DEFAULT_TAB;

  useEffect(() => {
    void dispatch(fetchProjectById(id));
    return () => {
      dispatch(resetProjectView());
    };
  }, [dispatch, id]);

  if (loading) {
    // Шапку страницы рисует ProjectsNavbar (у /projects нет общей) — держим её высоту и меню.
    return (
      <>
        <div className={APP_CHROME_HEADER_CLASS}>
          <AppLayout.MenuToggle className="shrink-0 min-h-9 min-w-9" />
          <Skeleton animationType="pulse" aria-hidden="true" className="h-6 w-48 rounded" />
        </div>
        <DetailPageSkeleton
          className="analytics-layout"
          leading={<BackLink href={`/projects/${id}`} title="К проекту" />}
        />
      </>
    );
  }

  if (error || !project || project.id !== id) {
    return (
      <div className="analytics-layout flex flex-col gap-4 p-2 md:p-6">
        <BackLink href={`/projects/${id}`} title="К проекту" />
        <p className="text-muted">{error ?? 'Проект не найден'}</p>
      </div>
    );
  }

  const isProjectAdmin = project.isProjectAdmin;

  const handleTabChange = (key: React.Key) => {
    const next = String(key);
    if (!isTabKey(next) || next === selectedTab) return;

    const params = new URLSearchParams(searchParams.toString());
    if (next === DEFAULT_TAB) {
      params.delete(TAB_SEARCH_PARAM);
    } else {
      params.set(TAB_SEARCH_PARAM, next);
    }
    const query = params.toString();
    // pushState: без RSC-запроса; «назад» вернёт на предыдущую вкладку.
    window.history.pushState(null, '', query ? `${pathname}?${query}` : pathname);
  };

  return (
    <>
      <ProjectsNavbar
        projectId={project.id}
        projectName={project.name}
        projectDescription={project.description}
      />
      <div className="analytics-layout flex h-[calc(100dvh-4rem)] min-w-0 flex-col gap-4 overflow-y-auto p-2 md:p-6">
        <div>
          <BackLink href={`/projects/${project.id}`} title="К проекту" />
        </div>

        <Tabs
          className="w-full"
          selectedKey={selectedTab}
          variant="secondary"
          onSelectionChange={handleTabChange}
        >
          <Tabs.ListContainer className="min-w-0">
            <Tabs.List aria-label="Разделы проекта">
              <Tabs.Tab id="description" className="w-[200px]">
                Описание
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab id="members" className="w-[200px]">
                Участники
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab id="boards" className="w-[200px]">
                Доски
                <Tabs.Indicator />
              </Tabs.Tab>
            </Tabs.List>
          </Tabs.ListContainer>

          <Tabs.Panel id="description" className="mt-0 p-0 pt-4">
            {isProjectAdmin ? (
              <EditDescription project={project} />
            ) : (
              <div className="flex flex-col gap-4">
                {project.description ? (
                  <div>
                    <p className="text-muted mb-1 text-sm font-medium">Описание</p>
                    <p className="text-foreground text-sm whitespace-pre-wrap">
                      <WikiText text={project.description} />
                    </p>
                  </div>
                ) : null}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <p className="text-muted mb-1 text-sm font-medium">Владелец</p>
                    <p className="text-foreground text-sm">{formatProjectOwnerName(project.owner)}</p>
                  </div>
                  <div>
                    <p className="text-muted mb-1 text-sm font-medium">Создан</p>
                    <p className="text-foreground text-sm">{formatDateTime(project.createdAt)}</p>
                  </div>
                </div>
              </div>
            )}
          </Tabs.Panel>

          <Tabs.Panel id="members" className="mt-0 p-0 pt-4">
            <EditMembers
              project={project}
              currentUserId={currentUser?.id ?? null}
              isProjectAdmin={isProjectAdmin}
            />
          </Tabs.Panel>

          <Tabs.Panel id="boards" className="mt-0 p-0 pt-4">
            <ProjectBoardsList
              projectId={id}
              boards={project.boards}
              isProjectAdmin={isProjectAdmin || project.isOwner}
            />
          </Tabs.Panel>
        </Tabs>
      </div>
      <ProjectHistoryAside overlayOnMobile />
    </>
  );
}
