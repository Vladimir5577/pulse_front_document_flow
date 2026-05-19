'use client';

import { Spinner } from '@heroui/react';
import { useEffect } from 'react';
import { resetProjectView } from '@/redux/projects/projectsSlice';
import { fetchProjectById } from '@/redux/projects/projectsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { BoardsTabs } from './BoardsTabs';

interface ProjectItemProps {
  id: number;
}

export default function ProjectItem({ id }: ProjectItemProps) {
  const dispatch = useAppDispatch();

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

  return (
    <div className="flex flex-col gap-3 p-2 md:p-4">
      <BoardsTabs />

      {currentBoard ? (
        <div className="border-default-200 bg-default-50 text-muted flex min-h-[calc(100vh-220px)] items-center justify-center rounded-xl border border-dashed p-8 text-center text-sm">
          {currentBoard.title} — Kanban подключим на следующем шаге
        </div>
      ) : null}
    </div>
  );
}
