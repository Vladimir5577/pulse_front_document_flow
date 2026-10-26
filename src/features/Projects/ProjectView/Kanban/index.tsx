'use client';

import { useCallback, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { selectVisibleCardsByColumnId } from '@/redux/projects/selectors/projectsSelector';
import { setBoardCardAssignees } from '@/redux/taskView/thunks/cards';
import { updateBoardCardSubtask } from '@/redux/taskView/thunks/subtasks';
import type { BoardCard } from '@/types/features/projects';
import { KanbanBoard } from './KanbanBoard';
import { KanbanBoardSkeleton } from './KanbanBoardSkeleton';
import { KanbanCardMenu, type OpenCardMenu } from './KanbanCard/KanbanCardMenu';
import { useHorizontalDragToScroll } from './hooks/useHorizontalDragToScroll';
import { useTaskViewBoardSync } from './hooks/useTaskViewBoardSync';
import { KanbanStickerMenu, type OpenStickerMenu } from './KanbanSticker/KanbanStickerMenu';
import {
  KanbanStickerMenuDueDate,
  type KanbanStickerDueDateTask,
  type OpenStickerDueDate,
} from './KanbanSticker/KanbanStickerMenuDueDate';
import {
  KanbanStickerMenuLabels,
  type KanbanStickerLabelsTask,
  type OpenStickerLabels,
} from './KanbanSticker/KanbanStickerMenuLabels';
import { KanbanStickerMenuPriority, type KanbanStickerPriorityTask, type OpenStickerPriority } from './KanbanSticker/KanbanStickerMenuPriority';
import { KanbanStickerMenuUserAssign, type KanbanStickerUserAssignTask, type OpenStickerUserAssignee } from './KanbanSticker/KanbanStickerMenuUserAssign';

export function KanbanHeroUI() {
  const dispatch = useAppDispatch();
  useTaskViewBoardSync();
  const boardScrollRef = useRef<HTMLDivElement>(null);
  const { isDragging: isBoardDragScrolling, onPointerDown: onBoardDragScrollPointerDown } =
    useHorizontalDragToScroll(boardScrollRef);
  const projectId = useAppSelector((state) => state.projects.view.data?.id);
  const boardData = useAppSelector((state) => state.projects.boardView.data);
  const loading = useAppSelector((state) => state.projects.boardView.loading);
  const error = useAppSelector((state) => state.projects.boardView.error);
  const visibleCardsByColumnId = useAppSelector(selectVisibleCardsByColumnId);
  const [cardMenuTask, setCardMenuTask] = useState<BoardCard | null>(null);
  const [cardMenuTriggerElement, setCardMenuTriggerElement] = useState<Element | null>(null);
  const [stickerMenuTask, setStickerMenuTask] = useState<BoardCard | null>(null);
  const [stickerMenuTriggerElement, setStickerMenuTriggerElement] = useState<Element | null>(null);
  const [userAssignSession, setUserAssignSession] = useState<KanbanStickerUserAssignTask | null>(null);
  const [userAssignTriggerElement, setUserAssignTriggerElement] = useState<Element | null>(null);
  const userAssignTriggerRef = useRef<Element | null>(null);
  userAssignTriggerRef.current = userAssignTriggerElement;
  const [stickerDueDateTask, setStickerDueDateTask] = useState<KanbanStickerDueDateTask | null>(null);
  const [stickerDueDateTriggerElement, setStickerDueDateTriggerElement] = useState<Element | null>(null);
  const [stickerPriorityTask, setStickerPriorityTask] = useState<KanbanStickerPriorityTask | null>(null);
  const [stickerPriorityTriggerElement, setStickerPriorityTriggerElement] = useState<Element | null>(null);
  const [stickerLabelsTask, setStickerLabelsTask] = useState<KanbanStickerLabelsTask | null>(null);
  const [stickerLabelsTriggerElement, setStickerLabelsTriggerElement] = useState<Element | null>(null);

  // Card menu
  const openCardMenu: OpenCardMenu = useCallback((task, triggerElement) => {
    setCardMenuTask(task);
    setCardMenuTriggerElement(triggerElement);
  }, []);

  const closeCardMenu = () => {
    setCardMenuTask(null);
    setCardMenuTriggerElement(null);
  };

  // Sticker menu
  const openStickerMenu: OpenStickerMenu = useCallback((task, triggerElement) => {
    setStickerMenuTask(task);
    setStickerMenuTriggerElement(triggerElement);
  }, []);

  const closeStickerMenu = () => {
    setStickerMenuTask(null);
    setStickerMenuTriggerElement(null);
  };

  // Sticker due date
  const openStickerDueDate: OpenStickerDueDate = useCallback((task, triggerElement) => {
    setStickerDueDateTask({ id: task.id, title: task.title });
    setStickerDueDateTriggerElement(triggerElement);
  }, []);

  const closeStickerDueDate = () => {
    setStickerDueDateTask(null);
    setStickerDueDateTriggerElement(null);
  };

  // Sticker priority
  const openStickerPriority: OpenStickerPriority = useCallback((task, triggerElement) => {
    setStickerPriorityTask({ id: task.id, title: task.title });
    setStickerPriorityTriggerElement(triggerElement);
  }, []);

  const closeStickerPriority = () => {
    setStickerPriorityTask(null);
    setStickerPriorityTriggerElement(null);
  };

  // Sticker labels
  const openStickerLabels: OpenStickerLabels = useCallback((task, triggerElement) => {
    setStickerLabelsTask({ id: task.id, title: task.title });
    setStickerLabelsTriggerElement(triggerElement);
  }, []);

  const closeStickerLabels = () => {
    setStickerLabelsTask(null);
    setStickerLabelsTriggerElement(null);
  };

  const endUserAssignSession = () => {
    setUserAssignSession(null);
    setUserAssignTriggerElement(null);
  };

  // Sticker user assignee
  const onAssigneeChange = useCallback(async (userIds: string[]) => {
    if (!userAssignSession) return;

    if (userAssignSession.subtaskId != null) {
      await dispatch(
        updateBoardCardSubtask(userAssignSession.id, userAssignSession.subtaskId, {
          userId: userIds[0] != null ? Number(userIds[0]) : null,
        }),
      );
      return;
    }

    if (userIds.length === 0) {
      const cardId = userAssignSession.id;
      endUserAssignSession();
      await dispatch(setBoardCardAssignees(cardId, []));
      return;
    }

    const current = userAssignTriggerRef.current;
    const currentId = current?.getAttribute('data-assignee-id');
    const anchorStays =
      current?.isConnected === true && (currentId == null || userIds.includes(currentId));
    if (!anchorStays) {
      const next = document
        .querySelector(`[data-kanban-card-assignees="${userAssignSession.id}"]`)
        ?.querySelector(`[data-assignee-id="${userIds[0]}"]`);
      if (next) setUserAssignTriggerElement(next);
    }

    const assignees = await dispatch(
      setBoardCardAssignees(userAssignSession.id, userIds.map((id) => Number(id))),
    );
    setUserAssignSession((prev) =>
      prev && prev.id === userAssignSession.id && prev.subtaskId == null
        ? { ...prev, selectedUserIds: assignees.map((assignee) => String(assignee.id)) }
        : prev,
    );
  }, [dispatch, userAssignSession]);

  const openStickerUserAssignee: OpenStickerUserAssignee = useCallback((task, triggerElement) => {
    setUserAssignSession(task);
    setUserAssignTriggerElement(triggerElement);
  }, []);

  const closeUserAssignPopover = () => {
    setUserAssignTriggerElement(null);
  };

  if (loading) {
    return (
      <div className="app-scrollbar min-h-0 flex-1 overflow-x-auto overflow-y-hidden px-2 md:px-6">
        <KanbanBoardSkeleton />
      </div>
    );
  }

  if (error) {
    return <p className="text-muted p-4 text-sm p-2 md:px-6">{error}</p>;
  }

  if (!boardData || projectId == null) return null;

  return (
    <>
      <div
        ref={boardScrollRef}
        onPointerDown={onBoardDragScrollPointerDown}
        className={cn(
          'app-scrollbar-bold min-h-0 flex-1 overflow-x-auto overflow-y-hidden px-2 md:px-6',
          isBoardDragScrolling ? 'cursor-grabbing select-none' : '',
        )}
      >
        <KanbanBoard
          key={boardData.id}
          projectId={projectId}
          boardId={boardData.id}
          columns={boardData.columns}
          cardsByColumnId={visibleCardsByColumnId}
          onOpenCardMenu={openCardMenu}
          onOpenStickerMenu={openStickerMenu}
          onOpenStickerUserAssignee={openStickerUserAssignee}
          onOpenStickerDueDate={openStickerDueDate}
          onOpenStickerPriority={openStickerPriority}
          onOpenStickerLabels={openStickerLabels}
          openLabelsCardId={stickerLabelsTask?.id ?? null}
        />
      </div>
      <KanbanCardMenu
        task={cardMenuTask}
        triggerElement={cardMenuTriggerElement}
        onOpenChange={(open) => {
          if (!open) closeCardMenu();
        }}
      />
      <KanbanStickerMenu
        task={stickerMenuTask}
        triggerElement={stickerMenuTriggerElement}
        onOpenChange={(open) => {
          if (!open) closeStickerMenu();
        }}
        onOpenStickerUserAssignee={openStickerUserAssignee}
        onOpenStickerDueDate={openStickerDueDate}
        onOpenStickerPriority={openStickerPriority}
        onOpenStickerLabels={openStickerLabels}
      />
      <KanbanStickerMenuDueDate
        task={stickerDueDateTask}
        triggerElement={stickerDueDateTriggerElement}
        onOpenChange={(open) => {
          if (!open) closeStickerDueDate();
        }}
      />
      <KanbanStickerMenuPriority
        task={stickerPriorityTask}
        triggerElement={stickerPriorityTriggerElement}
        onOpenChange={(open) => {
          if (!open) closeStickerPriority();
        }}
      />
      <KanbanStickerMenuLabels
        task={stickerLabelsTask}
        triggerElement={stickerLabelsTriggerElement}
        onOpenChange={(open) => {
          if (!open) closeStickerLabels();
        }}
      />
      <KanbanStickerMenuUserAssign
        task={userAssignSession}
        triggerElement={userAssignTriggerElement}
        selectedUserIds={userAssignSession?.selectedUserIds ?? []}
        onAssigneeChange={onAssigneeChange}
        onOpenChange={(open) => {
          if (!open) closeUserAssignPopover();
        }}
        onSessionEnd={endUserAssignSession}
      />
    </>
  );
}
