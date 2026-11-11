'use client';

import { Archive, Copy, PaperPlane, Pencil } from '@gravity-ui/icons';
import { Popover } from '@heroui/react';
import { useMemo, useState } from 'react';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { boardPendingTaskMenuIdSet } from '@/redux/projects/slices';
import { selectBoardItems } from '@/redux/projects/selectors/projectsSelector';
import {
  archiveBoardCard,
  deleteBoardCard,
  duplicateBoardCard,
  updateBoardCard,
  updateBoardCardTitle,
} from '@/redux/taskView/thunks/cards';
import type { BoardCard } from '@/types/features/projects';
import { useConfirm, usePrompt } from '@/components/Dialog';
import { CardColorPalette, normalizeCardBorderColor } from './CardColorPalette';
import { DuplicateToBoardDialog, type CardToBoardMode } from '@/features/Projects/modals/DuplicateToBoardDialog';

const optionButtonClassName =
  'hover:bg-default flex w-full min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors cursor-pointer disabled:cursor-default disabled:opacity-50';

export type OpenCardMenu = (task: BoardCard, triggerElement: Element) => void;

interface KanbanCardMenuProps {
  task: BoardCard | null;
  triggerElement: Element | null;
  onOpenChange: (open: boolean) => void;
}

function clearCardMenuOpen(triggerElement: Element | null) {
  if (triggerElement instanceof HTMLElement) {
    triggerElement.removeAttribute('data-card-menu-open');
  }
}

export function KanbanCardMenu({ task, triggerElement, onOpenChange }: KanbanCardMenuProps) {
  const dispatch = useAppDispatch();
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const currentProjectId = useAppSelector((state) => state.projects.view.data?.id);
  const myProjects = useAppSelector((state) => state.auth.user?.projects);
  const projectBoards = useAppSelector((state) => state.projects.view.data?.boards);
  const currentBoardId = useAppSelector((state) => state.projects.view.currentBoardId);
  const boardItems = useAppSelector(selectBoardItems);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isDuplicating, setIsDuplicating] = useState(false);
  const [isUpdatingColor, setIsUpdatingColor] = useState(false);
  const [boardTransfer, setBoardTransfer] = useState<{
    cardId: number;
    mode: CardToBoardMode;
  } | null>(null);
  const confirmDialog = useConfirm();
  const promptDialog = usePrompt();

  const triggerRef = useMemo(
    () => ({ current: triggerElement }) as React.RefObject<Element | null>,
    [triggerElement],
  );

  const resolvedTask = useMemo(() => {
    if (!task) return null;
    return boardItems.find((item) => item.id === task.id) ?? task;
  }, [boardItems, task]);

  const hasOtherBoards = useMemo(
    () => (projectBoards ?? []).some((board) => board.id !== currentBoardId && !board.archivedAt),
    [projectBoards, currentBoardId],
  );
  const hasOtherProjects = useMemo(
    () => (myProjects ?? []).some((project) => project.id !== currentProjectId),
    [myProjects, currentProjectId],
  );

  const isDisabled = isDeleting || isArchiving || isEditing || isDuplicating || isUpdatingColor;

  if ((!resolvedTask || !triggerElement) && boardTransfer == null) return null;

  const closeMenu = () => {
    clearCardMenuOpen(triggerElement);
    onOpenChange(false);
  };

  const handleEdit = async () => {
    if (isDisabled || !resolvedTask) return;

    closeMenu();

    const title = await promptDialog({
      title: 'Переименовать задачу',
      label: 'Название задачи',
      defaultValue: resolvedTask.title,
      confirmLabel: 'Сохранить',
      required: true,
    });
    if (title == null) return;

    const trimmed = title.trim();
    if (!trimmed || trimmed === resolvedTask.title) return;

    setIsEditing(true);
    dispatch(boardPendingTaskMenuIdSet(resolvedTask.id));
    try {
      await dispatch(updateBoardCardTitle(resolvedTask.id, trimmed));
    } finally {
      setIsEditing(false);
      dispatch(boardPendingTaskMenuIdSet(null));
    }
  };

  const handleDuplicate = async () => {
    if (isDisabled || !resolvedTask) return;

    closeMenu();
    setIsDuplicating(true);
    dispatch(boardPendingTaskMenuIdSet(resolvedTask.id));
    try {
      await dispatch(duplicateBoardCard(resolvedTask.id));
    } finally {
      setIsDuplicating(false);
      dispatch(boardPendingTaskMenuIdSet(null));
    }
  };

  const openBoardTransfer = (mode: CardToBoardMode) => {
    if (isDisabled || !resolvedTask) return;
    if ((mode === 'move' || mode === 'moveProject') && !isActionAllowed('card_edit', memberRole)) {
      showRightsDeniedModal(true);
      closeMenu();
      return;
    }
    const cardId = resolvedTask.id;
    closeMenu();
    setBoardTransfer({ cardId, mode });
  };

  const handleColorChange = (nextColorId: string) => {
    if (!resolvedTask || isUpdatingColor) return;
    if (normalizeCardBorderColor(resolvedTask.borderColor) === nextColorId) {
      closeMenu();
      return;
    }

    setIsUpdatingColor(true);
    dispatch(boardPendingTaskMenuIdSet(resolvedTask.id));
    void dispatch(
      updateBoardCard(resolvedTask.id, { borderColor: nextColorId || null }),
    ).finally(() => {
      setIsUpdatingColor(false);
      dispatch(boardPendingTaskMenuIdSet(null));
      window.setTimeout(() => closeMenu(), 0);
    });
  };

  const handleArchive = async () => {
    if (!resolvedTask) return;
    const canArchiveCard = isActionAllowed('card_delete', memberRole);
    if (isDisabled) return;
    if (!canArchiveCard) {
      showRightsDeniedModal(true);
      closeMenu();
      return;
    }

    closeMenu();
    setIsArchiving(true);
    dispatch(boardPendingTaskMenuIdSet(resolvedTask.id));
    try {
      await dispatch(archiveBoardCard(resolvedTask.id));
    } finally {
      setIsArchiving(false);
      dispatch(boardPendingTaskMenuIdSet(null));
    }
  };

  const handleDelete = async () => {
    if (!resolvedTask) return;
    const canDeleteCard = isActionAllowed('card_delete', memberRole);
    if (isDisabled) return;
    if (!canDeleteCard) {
      showRightsDeniedModal(true);
      closeMenu();
      return;
    }

    closeMenu();

    const confirmed = await confirmDialog({
      title: 'Удалить задачу?',
      message: `Задача «${resolvedTask.title}» будет удалена без возможности восстановления.`,
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!confirmed) return;

    setIsDeleting(true);
    dispatch(boardPendingTaskMenuIdSet(resolvedTask.id));
    try {
      await dispatch(deleteBoardCard(resolvedTask.id));
    } finally {
      setIsDeleting(false);
      dispatch(boardPendingTaskMenuIdSet(null));
    }
  };

  return (
    <>
      {resolvedTask && triggerElement ? (
        <Popover
          isOpen
          onOpenChange={(open) => {
            if (!open) closeMenu();
          }}
        >
          <Popover.Trigger aria-hidden className="pointer-events-none sr-only" tabIndex={-1}>
            <span />
          </Popover.Trigger>
          <Popover.Content
            triggerRef={triggerRef}
            className="min-w-52 rounded-xl p-1"
            placement="bottom start"
            data-kanban-card-menu-popover=""
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            <Popover.Dialog aria-label={`Меню задачи «${resolvedTask.title}»`} className="p-0">
              <button
                type="button"
                disabled={isDisabled}
                className={optionButtonClassName}
                onClick={() => void handleEdit()}
              >
                <Pencil className="size-4" />
                Переименовать задачу
              </button>
              <button
                type="button"
                title={'Дублирование без вложенных файлов и комментариев'}
                disabled={isDisabled}
                className={optionButtonClassName}
                onClick={() => void handleDuplicate()}
              >
                <Copy className="size-4" />
                Дублировать задачу
              </button>
              <span
                className="block w-full"
                title={!hasOtherBoards ?
                  'В проекте пока нет других досок' :
                  'Дублирование без меток, вложенных файлов, комментариев'
                }>
                <button
                  type="button"
                  disabled={isDisabled || !hasOtherBoards}
                  className={optionButtonClassName}
                  onClick={() => openBoardTransfer('duplicate')}
                >
                  <Copy className="size-4" />
                  Дублировать на другую доску
                </button>
              </span>
              {/*<span*/}
              {/*  className="block w-full"*/}
              {/*  title={*/}
              {/*    !hasOtherBoards*/}
              {/*      ? 'В проекте пока нет других досок'*/}
              {/*      : 'Метки не переносятся — они принадлежат этой доске'*/}
              {/*  }*/}
              {/*>*/}
              {/*  <button*/}
              {/*    type="button"*/}
              {/*    disabled={isDisabled || !hasOtherBoards}*/}
              {/*    className={optionButtonClassName}*/}
              {/*    onClick={() => openBoardTransfer('move')}*/}
              {/*  >*/}
              {/*    <PaperPlane className="size-4" />*/}
              {/*    Перенести на другую доску*/}
              {/*  </button>*/}
              {/*</span>*/}
              {/*<span*/}
              {/*  className="block w-full"*/}
              {/*  title={*/}
              {/*    !hasOtherProjects*/}
              {/*      ? 'Нет других проектов'*/}
              {/*      : 'Метки не переносятся. Исполнители, которых нет в том проекте, снимаются'*/}
              {/*  }*/}
              {/*>*/}
              {/*  <button*/}
              {/*    type="button"*/}
              {/*    disabled={isDisabled || !hasOtherProjects}*/}
              {/*    className={optionButtonClassName}*/}
              {/*    onClick={() => openBoardTransfer('moveProject')}*/}
              {/*  >*/}
              {/*    <PaperPlane className="size-4" />*/}
              {/*    Перенести в другой проект*/}
              {/*  </button>*/}
              {/*</span>*/}
              <div className="my-1 px-2 py-1.5">
                <div className="flex flex-col">
                  <span className="text-muted text-[10px] font-semibold tracking-wider uppercase">
                    Цвет задачи
                  </span>
                  <CardColorPalette
                    activeColor={resolvedTask.borderColor}
                    disabled={isUpdatingColor}
                    onSelect={handleColorChange}
                  />
                </div>
              </div>
              <button
                type="button"
                disabled={isDisabled}
                className={optionButtonClassName}
                onClick={() => void handleArchive()}
              >
                <Archive className="size-4 text-danger" />
                <span className="text-danger">Архивировать задачу</span>
              </button>
              {/* <button
                type="button"
                disabled={isDisabled}
                className={optionButtonClassName}
                onClick={() => void handleDelete()}
              >
                <TrashBin className="size-4 text-danger" />
                <span className="text-danger">Удалить задачу</span>
              </button> */}
            </Popover.Dialog>
          </Popover.Content>
        </Popover>
      ) : null}
      {boardTransfer != null ? (
        <DuplicateToBoardDialog
          cardId={boardTransfer.cardId}
          mode={boardTransfer.mode}
          isOpen
          onOpenChange={(open) => {
            if (!open) setBoardTransfer(null);
          }}
        />
      ) : null}
    </>
  );
}
