'use client';

import { Button, useMediaQuery } from '@heroui/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { resetBoardView, resetProjectView, setCurrentBoardId } from '@/redux/projects/slices';
import { setTaskViewActiveTab } from '@/redux/taskView/slices';
import { fetchProjectBoard } from '@/redux/projects/thunks/boards';
import { closeTask, openTask, openTaskFromBoard } from '@/redux/taskView/thunks/cards';
import { deleteProject, fetchProjectById } from '@/redux/projects/thunks/project';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { AppAside, APP_ASIDE_TASKS_DEFAULT_SIZE, APP_ASIDE_TASKS_WIDTH_KEY } from '@/features/AppSidebar/AppAside';
import { ProjectHistoryAside } from '@/features/Projects/ProjectHistory';
import { ProjectsNavbar } from '@/features/Projects/ProjectsNavbar';
import { TaskView } from '@/features/TaskView';
import { getFirstBoardId } from '@/features/Projects/utils/boardReorder';
import { isHistoryQuery, projectBoardPath, projectTaskPath, withHistoryQuery } from '@/features/Projects/utils/projectViewPaths';
import { BoardsTabs } from './BoardsTabs';
import { KanbanHeroUI } from './Kanban';
import { ProjectViewContentSkeleton } from './ProjectViewContentSkeleton';
import { i18n } from '@/localization';
import type { TaskViewActiveTab } from '@/types/features/taskView';

const TAB_SEARCH_PARAM = 'tab';

const LG_MEDIA = '(min-width: 1024px)';

const EDIT_DIALOG_TABS = ['comments', 'description', 'subtasks', 'time', 'info'] as const satisfies readonly TaskViewActiveTab[];

function isTaskViewTab(value: unknown): value is TaskViewActiveTab {
  return typeof value === 'string' && (EDIT_DIALOG_TABS as readonly string[]).includes(value);
}

interface ProjectItemProps {
  id: number;
  /** Из path `board-<id>`; null = короткий `/projects/:id` → редирект на первую (или текущую после reorder). */
  boardId?: number | null;
  /** Из path `task-<id>`. */
  taskId?: number | null;
}

export default function ProjectItem({ id, boardId: boardIdFromPath = null, taskId: taskIdFromPath = null }: ProjectItemProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const [isDeleting, setIsDeleting] = useState(false);
  const isLg = useMediaQuery(LG_MEDIA);

  const { data: project, loading, error, currentBoardId } = useAppSelector(
    (state) => state.projects.view,
  );
  const cardId = useAppSelector((state) => state.taskView.card.cardId);
  const historyOpen = useAppSelector((state) => state.projects.historyView.open);
  const loadedBoardId = useAppSelector((state) => state.projects.boardView.data?.id);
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
  const prevCardIdRef = useRef<number | null>(cardId);

  useEffect(() => {
    currentBoardIdRef.current = currentBoardId;
  }, [currentBoardId]);

  useEffect(() => {
    const prev = prevCardIdRef.current;
    prevCardIdRef.current = cardId;
    cardIdRef.current = cardId;

    // Панель закрылась извне (архивация/удаление/перенос или realtime card_deleted) —
    // убираем /task-* через push, чтобы работала кнопка «Назад» и повторный клик по уведомлению.
    if (
      prev != null &&
      cardId == null &&
      taskIdFromPath === prev &&
      !historyOpen &&
      project != null &&
      project.id === id
    ) {
      router.push(
        currentBoardId != null ? projectBoardPath(project.id, currentBoardId) : `/projects/${project.id}`,
        { scroll: false },
      );
    }
  }, [cardId, currentBoardId, historyOpen, id, project, router, taskIdFromPath]);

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

    const firstBoardId = getFirstBoardId(project.boards);
    if (firstBoardId == null) return;

    // Невалидная или архивная доска в path → первая активная, но задачу в URL сохраняем.
    if (
      boardIdFromPath != null &&
      !project.boards.some((board) => board.id === boardIdFromPath)
    ) {
      router.replace(
        withHistoryQuery(
          taskIdFromPath != null
            ? projectTaskPath(id, firstBoardId, taskIdFromPath)
            : projectBoardPath(id, firstBoardId),
          taskIdFromPath == null && isHistoryQuery(searchParams),
        ),
        { scroll: false },
      );
      return;
    }

    const current = currentBoardIdRef.current;

    // Короткий `/projects/:id` [ /task-* ] → явный board- (permalink не плывёт после reorder).
    if (boardIdFromPath == null) {
      const pinId =
        current != null &&
        current !== firstBoardId &&
        project.boards.some((board) => board.id === current)
          ? current
          : firstBoardId;
      if (pinId !== current) {
        dispatch(setCurrentBoardId(pinId));
      }
      router.replace(
        withHistoryQuery(
          taskIdFromPath != null
            ? projectTaskPath(id, pinId, taskIdFromPath)
            : projectBoardPath(id, pinId),
          taskIdFromPath == null && isHistoryQuery(searchParams),
        ),
        { scroll: false },
      );
      return;
    }

    if (boardIdFromPath !== current) {
      dispatch(setCurrentBoardId(boardIdFromPath));
    }
  }, [boardIdFromPath, dispatch, id, project, router, searchParams, taskIdFromPath]);

  useEffect(() => {
    if (!project || project.id !== id) {
      return;
    }

    if (taskIdFromPath != null) {
      const noActiveBoards = project.boards.length === 0;
      if (!noActiveBoards) {
        if (!boardBelongsToProject || loadedBoardId !== currentBoardId) {
          return;
        }
      }

      const isNewCard = taskIdFromPath !== cardIdRef.current;
      if (isNewCard) {
        void dispatch(noActiveBoards ? openTask(taskIdFromPath) : openTaskFromBoard(taskIdFromPath));
      }

      const tabParam = searchParams.get(TAB_SEARCH_PARAM);
      if (isTaskViewTab(tabParam)) {
        dispatch(setTaskViewActiveTab(tabParam));
      } else if (isNewCard) {
        dispatch(setTaskViewActiveTab('comments'));
      }
      return;
    }

    if (cardIdRef.current != null) {
      dispatch(closeTask());
    }
  }, [
    boardBelongsToProject,
    currentBoardId,
    dispatch,
    id,
    loadedBoardId,
    project,
    searchParams,
    taskIdFromPath,
  ]);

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

  if (loading && !isProjectLoaded) {
    return (
      <div className="overflow-hidden overscroll-none">
        <ProjectsNavbar
          projectId={id}
          projectName={sidebarProjectName ?? ''}
          hideActions
        />
        <ProjectViewContentSkeleton />
      </div>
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

  const handleCloseTask = () => {
    if (taskIdFromPath != null) {
      router.push(
        currentBoardId != null ? projectBoardPath(project.id, currentBoardId) : `/projects/${project.id}`,
        { scroll: false },
      );
      return;
    }
    dispatch(closeTask());
  };

  return (
    <div className="overflow-hidden overscroll-none">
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

        {currentBoard ? <KanbanHeroUI /> : null}
      </div>
      {historyOpen ? (
        <ProjectHistoryAside overlayOnMobile />
      ) : !cardId ? null : isLg ? (
        <AppAside
          decorativeResizeHandle
          widthKey={APP_ASIDE_TASKS_WIDTH_KEY}
          defaultSize={APP_ASIDE_TASKS_DEFAULT_SIZE}
        >
          <div className="bg-background flex h-full min-h-0 flex-col overflow-hidden">
            <TaskView onClose={handleCloseTask} />
          </div>
        </AppAside>
      ) : (
        // Канбан не размонтируем: иначе скролл колонок сбрасывается и
        // task-view-changed никто не слушает. Оверлей как у /my.
        <div
          className="bg-background fixed inset-0 z-30 flex h-dvh min-h-0 flex-col overflow-hidden overscroll-none"
          data-fullscreen-detail=""
        >
          <TaskView onClose={handleCloseTask} />
        </div>
      )}
    </div>
  );
}
