'use client';

import { useState } from 'react';
import { useAppSelector } from '@/redux/hooks';
import type { BoardCard } from '@/types/features/projects';
import { KanbanBoard } from './KanbanBoard';
import { KanbanBoardSkeleton } from './KanbanBoardSkeleton';
import { EditDialog } from './KanbanCard/EditDialog';
import { KanbanStickerMenu } from './KanbanSticker/KanbanStickerMenu';
import { KanbanStickerMenuUserAssign } from './KanbanSticker/KanbanStickerMenuUserAssign';

export function KanbanHeroUI() {
  const projectId = useAppSelector((state) => state.projects.view.data?.id);
  const boardData = useAppSelector((state) => state.projects.boardView.data);
  const loading = useAppSelector((state) => state.projects.boardView.loading);
  const error = useAppSelector((state) => state.projects.boardView.error);
  const [stickerMenuTask, setStickerMenuTask] = useState<BoardCard | null>(null);
  const [stickerUserAssigneeTask, setStickerUserAssigneeTask] = useState<BoardCard | null>(null);

  if (loading) {
    return (
      <div className="min-h-0 flex-1 overflow-x-auto overflow-y-hidden">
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
      <div className="min-h-0 flex-1 overflow-x-auto overflow-y-hidden">
        <KanbanBoard
          key={boardData.id}
          projectId={projectId}
          boardId={boardData.id}
          columns={boardData.columns}
          items={boardData.items}
          onOpenStickerMenu={setStickerMenuTask}
          onOpenTaskUserAssignee={setStickerUserAssigneeTask}
        />
      </div>
      <EditDialog />
      <KanbanStickerMenu
        task={stickerMenuTask}
        onOpenChange={(open) => {
          if (!open) setStickerMenuTask(null);
        }}
        onOpenTaskUserAssignee={setStickerUserAssigneeTask}
      />
      <KanbanStickerMenuUserAssign
        task={stickerUserAssigneeTask}
        onOpenChange={(open) => {
          if (!open) setStickerUserAssigneeTask(null);
        }}
      />
    </>
  );
}
