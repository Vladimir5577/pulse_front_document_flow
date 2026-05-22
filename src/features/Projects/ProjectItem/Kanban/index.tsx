'use client';

import { Spinner } from '@heroui/react';
import { useAppSelector } from '@/redux/hooks';
import { KanbanBoard } from './KanbanBoard';
import { EditDialog } from './KanbanCard/EditDialog';

export function KanbanHeroUI() {
  const boardData = useAppSelector((state) => state.projects.boardView.data);
  const loading = useAppSelector((state) => state.projects.boardView.loading);
  const error = useAppSelector((state) => state.projects.boardView.error);

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <Spinner size="lg" color="accent" />
      </div>
    );
  }

  if (error) {
    return <p className="text-muted p-4 text-sm">{error}</p>;
  }

  if (!boardData) return null;

  return (
    <>
      <div className="min-h-0 flex-1 overflow-x-auto overflow-y-hidden">
        <KanbanBoard
          key={boardData.id}
          columns={boardData.columns}
          items={boardData.items}
        />
      </div>
      <EditDialog />
    </>
  );
}
