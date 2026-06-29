'use client';

import { useAppSelector } from '@/redux/hooks';
import { KanbanBoard } from './KanbanBoard';
import { KanbanBoardSkeleton } from './KanbanBoardSkeleton';
import { EditDialog } from './KanbanCard/EditDialog';

export function KanbanHeroUI() {
  const projectId = useAppSelector((state) => state.projects.view.data?.id);
  const boardData = useAppSelector((state) => state.projects.boardView.data);
  const loading = useAppSelector((state) => state.projects.boardView.loading);
  const error = useAppSelector((state) => state.projects.boardView.error);

  if (loading) {
    return (
      <div className="app-scrollbar min-h-0 flex-1 overflow-x-auto overflow-y-hidden">
        <KanbanBoardSkeleton />
      </div>
    );
  }

  if (error) {
    return <p className="text-muted p-4 text-sm">{error}</p>;
  }

  if (!boardData || projectId == null) return null;

  return (
    <>
      <div className="app-scrollbar min-h-0 flex-1 overflow-x-auto overflow-y-hidden">
        <KanbanBoard
          key={boardData.id}
          projectId={projectId}
          boardId={boardData.id}
          columns={boardData.columns}
          items={boardData.items}
        />
      </div>
      <EditDialog />
    </>
  );
}
