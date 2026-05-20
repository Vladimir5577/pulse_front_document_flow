'use client';

import { Spinner, Button } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { resetProjectView } from '@/redux/projects/projectsSlice';
import { deleteProject, fetchProjectById } from '@/redux/projects/projectsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { BoardsTabs } from './BoardsTabs';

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
    void dispatch(fetchProjectById(id));
    return () => {
      dispatch(resetProjectView());
    };
  }, [dispatch, id]);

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
    <div className="flex flex-col gap-3 p-2 md:p-4">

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

      {currentBoard ? (
        <div className="border-default-200 bg-default-50 text-muted flex min-h-[calc(100vh-220px)] items-center justify-center rounded-xl border border-dashed p-8 text-center text-sm">
          {currentBoard.title} — Kanban подключим на следующем шаге
        </div>
      ) : null}
    </div>
  );
}
