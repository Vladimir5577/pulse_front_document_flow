'use client';

import { Button, Dropdown, Label, Spinner } from '@heroui/react';
import { EllipsisVertical, Pencil, TrashBin, Archive } from '@gravity-ui/icons';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { deleteProjectBoard, renameProjectBoard } from '@/redux/projects/thunks/boards';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { projectBoardArchivePath } from '@/features/Projects/utils/projectViewPaths';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { cn } from '@/lib/utils';
import type { ProjectBoard } from '@/types/features/projects';
import { useConfirm, usePrompt } from '@/components/Dialog';

interface BoardsTabsMenuProps {
  board: ProjectBoard;
  projectId: number;
  isBusy: boolean;
  isSelected: boolean;
  /** Классы кнопки меню — вкладка задаёт ими свой цвет активного состояния. */
  btnClassName?: string;
}

export function BoardsTabsMenu({
  board,
  projectId,
  isBusy,
  isSelected,
  btnClassName,
}: BoardsTabsMenuProps) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const confirmDialog = useConfirm();
  const promptDialog = usePrompt();

  const isDisabled = isBusy || isDeleting || isRenaming;
  const isVisible = isSelected || isMenuOpen || isDeleting || isRenaming;

  const handleMenuOpenChange = (open: boolean) => {
    if (open) {
      const canEditBoard = isActionAllowed('board_edit', memberRole);
      const canDeleteBoard = isActionAllowed('board_delete', memberRole);
      if (!canEditBoard && !canDeleteBoard) {
        showRightsDeniedModal(true);
        return;
      }
    }
    setIsMenuOpen(open);
  };

  const handleRename = async () => {
    if (isDisabled) return;

    const title = await promptDialog({
      title: 'Переименовать доску',
      label: 'Название доски',
      defaultValue: board.title,
      confirmLabel: 'Сохранить',
      required: true,
    });
    if (title == null) return;

    const trimmed = title.trim();
    if (!trimmed || trimmed === board.title) return;

    setIsRenaming(true);
    try {
      await dispatch(renameProjectBoard(projectId, board.id, trimmed));
    } finally {
      setIsRenaming(false);
    }
  };

  const handleTasksArchive = () => {
    router.push(projectBoardArchivePath(projectId, board.id));
  };

  const handleDelete = async () => {
    if (isDisabled) return;
    const confirmed = await confirmDialog({
      title: 'Удалить доску?',
      message: `Доска «${board.title}» будет удалена со всеми колонками и задачами.`,
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!confirmed) return;

    setIsDeleting(true);
    try {
      await dispatch(deleteProjectBoard(projectId, board.id));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <span
      className={cn(
        'shrink-0 transition-opacity duration-150',
        isVisible ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100',
      )}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <Dropdown isOpen={isMenuOpen} onOpenChange={handleMenuOpenChange}>
        <Button
          isIconOnly
          size="sm"
          variant="ghost"
          aria-label={`Меню доски «${board.title}»`}
          isDisabled={isDisabled}
          className={cn('boards-tabs-menu__btn size-6 shrink-0', btnClassName)}
        >
          {isDeleting || isRenaming ? (
            <Spinner size="sm" color="current" />
          ) : (
            <EllipsisVertical className="size-4" />
          )}
        </Button>
        <Dropdown.Popover className="rounded-xl">
          <Dropdown.Menu
            onAction={(key) => {
              if (key === 'rename') {
                void handleRename();
              }
              if (key === 'archive') {
                void handleTasksArchive();
              }
              if (key === 'delete') {
                void handleDelete();
              }
            }}
          >
            <Dropdown.Item id="rename" textValue="Переименовать доску">
              <Pencil className="size-4" />
              <Label>Переименовать доску</Label>
            </Dropdown.Item>
            <Dropdown.Item id="archive" textValue="Архив задач">
              <Archive className="size-4" />
              <Label>Архив доски</Label>
            </Dropdown.Item>
            <Dropdown.Item id="delete" textValue="Удалить доску">
              <TrashBin className="size-4" />
              <Label>Удалить доску</Label>
            </Dropdown.Item>
          </Dropdown.Menu>
        </Dropdown.Popover>
      </Dropdown>
    </span>
  );
}
