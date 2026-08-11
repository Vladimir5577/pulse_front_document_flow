'use client';

import { Button } from '@heroui/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { resetBoardView, resetProjectView, setCurrentBoardId, setEditDialogActiveTab } from '@/redux/projects/slices';
import { fetchProjectBoard } from '@/redux/projects/thunks/boards';
import { closeBoardCardView, openBoardCard } from '@/redux/projects/thunks/cards';
import { deleteProject, fetchProjectById } from '@/redux/projects/thunks/project';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { ProjectsNavbar } from '@/features/Projects/ProjectsNavbar';
import { getFirstBoardId } from '@/features/Projects/utils/boardReorder';
import { projectBoardPath, projectTaskPath } from '@/features/Projects/utils/projectViewPaths';
import { BoardsTabs } from './BoardsTabs';
import { KanbanHeroUI } from './Kanban';
import { ProjectViewContentSkeleton } from './ProjectViewContentSkeleton';
import { i18n } from '@/localization';
import { cn } from '@/lib/utils';
import type { EditDialogActiveTab } from '@/types/features/projects';

const TAB_SEARCH_PARAM = 'tab';

const EDIT_DIALOG_TABS = ['comments', 'description', 'subtasks', 'info'] as const satisfies readonly EditDialogActiveTab[];

function isEditDialogTab(value: unknown): value is EditDialogActiveTab {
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

    const firstBoardId = getFirstBoardId(project.boards);
    if (firstBoardId == null) return;

    // Невалидный board в path → первая доска.
    if (
      boardIdFromPath != null &&
      !project.boards.some((board) => board.id === boardIdFromPath)
    ) {
      router.replace(projectBoardPath(id, firstBoardId), { scroll: false });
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
        taskIdFromPath != null
          ? projectTaskPath(id, pinId, taskIdFromPath)
          : projectBoardPath(id, pinId),
        { scroll: false },
      );
      return;
    }

    if (boardIdFromPath !== current) {
      dispatch(setCurrentBoardId(boardIdFromPath));
    }
  }, [boardIdFromPath, dispatch, id, project, router, taskIdFromPath]);

  useEffect(() => {
    if (!isProjectLoaded || !boardBelongsToProject) {
      return;
    }

    if (taskIdFromPath != null) {
      const isNewCard = taskIdFromPath !== cardIdRef.current;
      if (isNewCard) {
        void dispatch(openBoardCard(taskIdFromPath));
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
  }, [boardBelongsToProject, dispatch, isProjectLoaded, searchParams, taskIdFromPath]);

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
      <div className="flex h-[calc(100dvh-4rem)] flex-col">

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

        {/* Полоса вкладок и холст доски — соседи в одной колонке: вкладка
            «перетекает» в холст, поэтому их кромки должны стоять вплотную.
            Радиусы верхних углов холста считает useDynamicTabShape: они
            схлопываются в ноль, когда активная вкладка подходит к краю. */}
        <div className="flex min-h-0 flex-1 flex-col">
          <BoardsTabs />
          <div
            data-dyn-canvas
            className={cn(
              'flex min-h-0 flex-1 flex-col',
              'dyn-tabs:bg-[var(--dyn-tabs-surface)]',
              'dyn-tabs:rounded-tl-[var(--dyn-can-r-l,10px)] dyn-tabs:rounded-tr-[var(--dyn-can-r-r,10px)]',
            )}
          >
            {currentBoard ? <KanbanHeroUI /> : null}
          </div>
        </div>
      </div>
    </>
  );
}
