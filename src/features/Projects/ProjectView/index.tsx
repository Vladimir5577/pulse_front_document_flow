'use client';

import { Button } from '@heroui/react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { resetBoardView, resetProjectView, setCurrentBoardId } from '@/redux/projects/projectsSlice';
import { fetchProjectBoard } from '@/redux/projects/projectsThunkBoards';
import { deleteProject, fetchProjectById } from '@/redux/projects/projectsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { ProjectsNavbar } from '@/features/Projects/ProjectsNavbar';
import { BoardsTabs } from './BoardsTabs';
import { KanbanHeroUI } from './Kanban';
import { ProjectViewContentSkeleton } from './ProjectViewContentSkeleton';
import { i18n } from '@/localization';

const BOARD_SEARCH_PARAM = 'board';

interface ProjectItemProps {
  id: number;
}

export default function ProjectItem({ id }: ProjectItemProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const [isDeleting, setIsDeleting] = useState(false);

  const { data: project, loading, error, currentBoardId } = useAppSelector(
    (state) => state.projects.view,
  );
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

  useEffect(() => {
    const boardParam = searchParams.get(BOARD_SEARCH_PARAM);
    const parsed = boardParam != null ? Number(boardParam) : NaN;
    dispatch(setCurrentBoardId(Number.isFinite(parsed) ? parsed : null));
    dispatch(resetBoardView());
    void dispatch(fetchProjectById(id));
    return () => {
      dispatch(resetProjectView());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, id]);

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

  useEffect(() => {
    if (!project || project.id !== id) {
      return;
    }
    const params = new URLSearchParams(searchParams.toString());
    const currentParam = params.get(BOARD_SEARCH_PARAM);
    const firstBoardId = project.boards[0]?.id ?? null;
    const isFirstBoard = currentBoardId != null && currentBoardId === firstBoardId;
    const shouldHaveParam = currentBoardId != null && !isFirstBoard;

    if (!shouldHaveParam) {
      if (currentParam != null) {
        params.delete(BOARD_SEARCH_PARAM);
        const query = params.toString();
        router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
      }
      return;
    }

    const nextParam = String(currentBoardId);
    if (currentParam !== nextParam) {
      params.set(BOARD_SEARCH_PARAM, nextParam);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    }
  }, [currentBoardId, id, pathname, project, router, searchParams]);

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
      <div className="flex h-[calc(100dvh-4rem)] flex-col gap-1 p-2 md:px-6">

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
    </>
  );
}
