'use client';

import { Button, Tabs } from '@heroui/react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { resetBoardView, resetProjectView, setCurrentBoardId, setEditDialogActiveTab } from '@/redux/projects/projectsSlice';
import { fetchProjectBoard } from '@/redux/projects/projectsThunkBoards';
import { closeBoardCardView, openBoardCard } from '@/redux/projects/projectsThunkCards';
import { deleteProject, fetchProjectById } from '@/redux/projects/projectsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { ProjectsNavbar } from '@/features/Projects/ProjectsNavbar';
import { BoardsTabs } from './BoardsTabs';
import { useGanttExtensionEnabled } from '@/features/Extensions/useGanttExtensionEnabled';
import { GanttView } from './Gantt';
import { KanbanHeroUI } from './Kanban';
import { ProjectViewContentSkeleton } from './ProjectViewContentSkeleton';
import { i18n } from '@/localization';
import type { EditDialogActiveTab } from '@/types/features/projects';

const BOARD_SEARCH_PARAM = 'board';
const TASK_SEARCH_PARAM = 'task';
const TAB_SEARCH_PARAM = 'tab';
const VIEW_SEARCH_PARAM = 'view';

type ProjectViewMode = 'board' | 'gantt';

const EDIT_DIALOG_TABS = ['comments', 'description', 'subtasks', 'info'] as const satisfies readonly EditDialogActiveTab[];

function isEditDialogTab(value: unknown): value is EditDialogActiveTab {
  return typeof value === 'string' && (EDIT_DIALOG_TABS as readonly string[]).includes(value);
}

interface ProjectItemProps {
  id: number;
}

export default function ProjectItem({ id }: ProjectItemProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const [isDeleting, setIsDeleting] = useState(false);
  const ganttExtensionEnabled = useGanttExtensionEnabled();

  const viewMode: ProjectViewMode =
    ganttExtensionEnabled && searchParams.get(VIEW_SEARCH_PARAM) === 'gantt'
      ? 'gantt'
      : 'board';

  const handleViewModeChange = (key: React.Key | null) => {
    if (key !== 'board' && key !== 'gantt') return;
    const params = new URLSearchParams(searchParams.toString());
    if (key === 'board') {
      params.delete(VIEW_SEARCH_PARAM);
    } else {
      params.set(VIEW_SEARCH_PARAM, key);
    }
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  useEffect(() => {
    if (ganttExtensionEnabled) return;
    if (searchParams.get(VIEW_SEARCH_PARAM) !== 'gantt') return;
    const params = new URLSearchParams(searchParams.toString());
    params.delete(VIEW_SEARCH_PARAM);
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [ganttExtensionEnabled, pathname, router, searchParams]);

  const { data: project, loading, error, currentBoardId } = useAppSelector(
    (state) => state.projects.view,
  );
  const cardId = useAppSelector((state) => state.projects.cardView.cardId);
  const sidebarProjectName = useAppSelector(
    (state) => state.auth.user?.projects?.find((item) => item.id === id)?.name,
  );

  const currentBoard =
    project?.boards.find((b) => b.id === currentBoardId) ?? null;

  const isProjectLoaded = project != null && project.id === id;
  const boardBelongsToProject =
    isProjectLoaded &&
    currentBoardId != null &&
    project.boards.some((b) => b.id === currentBoardId);

  const currentBoardIdRef = useRef(currentBoardId);
  const cardIdRef = useRef(cardId);

  useEffect(() => {
    currentBoardIdRef.current = currentBoardId;
  }, [currentBoardId]);

  useEffect(() => {
    cardIdRef.current = cardId;
  }, [cardId]);

  useEffect(() => {
    dispatch(resetBoardView());
    void dispatch(fetchProjectById(id));
    return () => {
      dispatch(resetProjectView());
    };
  }, [dispatch, id]);

  useEffect(() => {
    if (!project || project.id !== id || project.boards.length === 0) {
      return;
    }

    const boardParam = searchParams.get(BOARD_SEARCH_PARAM);
    const parsed = boardParam != null ? Number(boardParam) : NaN;
    const firstBoardId = project.boards[0].id;
    const boardIdFromUrl =
      Number.isFinite(parsed) && project.boards.some((board) => board.id === parsed)
        ? parsed
        : firstBoardId;

    if (boardIdFromUrl !== currentBoardIdRef.current) {
      dispatch(setCurrentBoardId(boardIdFromUrl));
    }
  }, [dispatch, id, project, searchParams]);

  useEffect(() => {
    if (!isProjectLoaded || !boardBelongsToProject) {
      return;
    }

    const taskParam = searchParams.get(TASK_SEARCH_PARAM);
    const parsed = taskParam != null ? Number.parseInt(taskParam, 10) : NaN;
    const taskIdFromUrl = Number.isFinite(parsed) && parsed > 0 ? parsed : null;

    if (taskIdFromUrl != null) {
      const isNewCard = taskIdFromUrl !== cardIdRef.current;
      if (isNewCard) {
        void dispatch(openBoardCard(taskIdFromUrl));
      }

      const tabParam = searchParams.get(TAB_SEARCH_PARAM);
      if (isEditDialogTab(tabParam)) {
        dispatch(setEditDialogActiveTab(tabParam));
      } else if (isNewCard) {
        dispatch(setEditDialogActiveTab('comments'));
      }
      return;
    }

    if (cardIdRef.current != null) {
      dispatch(closeBoardCardView());
    }
  }, [boardBelongsToProject, dispatch, isProjectLoaded, searchParams]);

  useEffect(() => {
    if (!isProjectLoaded) {
      return;
    }
    if (currentBoardId == null) {
      dispatch(resetBoardView());
      return;
    }
    if (!boardBelongsToProject) {
      return;
    }
    void dispatch(fetchProjectBoard(id, currentBoardId));
  }, [dispatch, id, currentBoardId, isProjectLoaded, boardBelongsToProject]);

  if (loading) {
    return (
      <>
        <ProjectsNavbar
          projectId={id}
          projectName={sidebarProjectName ?? ''}
          hideActions
        />
        <ProjectViewContentSkeleton />
      </>
    );
  }

  if (error || !project) {
    return <div className="p-2 md:p-6">
      { error && i18n(error) }
    </div>;
  }

  const handleDeleteProject = async () => {
    if (!project.isOwner || isDeleting) {
      return;
    }

    if (!window.confirm(`Удалить проект «${project.name}»?`)) {
      return;
    }

    setIsDeleting(true);
    try {
      await dispatch(deleteProject(project.id));
      dispatch(resetProjectView());
      router.push('/');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <ProjectsNavbar
        projectId={project.id}
        projectName={project.name}
        projectDescription={project.description}
      />
      <div className="flex h-[calc(100dvh-4rem)] flex-col gap-1">

        {project.isOwner ? (
          <Button
            variant="danger"
            className="hidden"
            isDisabled={isDeleting}
            onPress={() => void handleDeleteProject()}
          >
            {isDeleting ? 'Удаление…' : 'Удалить проект'}
          </Button>
        ) : null}

        <BoardsTabs />

        {currentBoard ? (
          <>
            {ganttExtensionEnabled ? (
              <div className="flex shrink-0 items-center px-2 md:px-6">
                <Tabs
                  aria-label="Режим просмотра проекта"
                  selectedKey={viewMode}
                  variant="secondary"
                  onSelectionChange={handleViewModeChange}
                >
                  <Tabs.List>
                    <Tabs.Tab id="board">
                      Доска
                      <Tabs.Indicator />
                    </Tabs.Tab>
                    <Tabs.Tab id="gantt">
                      Гант
                      <Tabs.Indicator />
                    </Tabs.Tab>
                  </Tabs.List>
                </Tabs>
              </div>
            ) : null}

            {viewMode === 'gantt' ? <GanttView /> : <KanbanHeroUI />}
          </>
        ) : null}
      </div>
    </>
  );
}
