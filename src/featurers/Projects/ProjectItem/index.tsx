'use client';

import { Spinner, Button } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { resetBoardView, resetProjectView, setCurrentBoardId } from '@/redux/projects/projectsSlice';
import { deleteProject, fetchProjectBoard, fetchProjectById } from '@/redux/projects/projectsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { BoardsTabs } from './BoardsTabs';
import { KanbanHeroUI } from './Kanban';

interface ProjectItemProps {
  id: number;
}

export default function ProjectItem({ id }: ProjectItemProps) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [isDeleting, setIsDeleting] = useState(false);

  const { data: project, loading, error, currentBoardId } = useAppSelector(
    (state) => state.projects.view,
  );

  const currentBoard =
    project?.boards.find((b) => b.id === currentBoardId) ?? null;

  useEffect(() => {
    dispatch(setCurrentBoardId(null));
    dispatch(resetBoardView());
    void dispatch(fetchProjectById(id));
    return () => {
      dispatch(resetProjectView());
    };
  }, [dispatch, id]);

  useEffect(() => {
    if (!project || project.id !== id) {
      return;
    }
    if (currentBoardId == null) {
      dispatch(resetBoardView());
      return;
    }
    const boardBelongsToProject = project.boards.some((b) => b.id === currentBoardId);
    if (!boardBelongsToProject) {
      return;
    }
    void dispatch(fetchProjectBoard(id, currentBoardId));
  }, [dispatch, id, currentBoardId, project]);

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center p-6">
        <Spinner size="lg" color="accent" />
      </div>
    );
  }

  if (error || !project) {
    return <div className="p-2 md:p-6">{error ?? 'Проект не найден'}</div>;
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
    <div className="flex h-[calc(100dvh-4rem)] flex-col gap-3 p-2 md:p-4">

      {project.isOwner ? (
        <Button
          variant="danger"
          isDisabled={isDeleting}
          onPress={() => void handleDeleteProject()}
        >
          {isDeleting ? 'Удаление…' : 'Удалить проект'}
        </Button>
      ) : null}

      <BoardsTabs />

      {currentBoard ? <KanbanHeroUI /> : null}
    </div>
  );
}
