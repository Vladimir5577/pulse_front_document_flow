'use client';

import { Button, Dropdown, Label, Spinner } from '@heroui/react';
import { EllipsisVertical, Pencil, TrashBin } from '@gravity-ui/icons';
import { useState } from 'react';
import { deleteProjectBoard, renameProjectBoard } from '@/redux/projects/projectsThunkBoards';
import { useAppDispatch } from '@/redux/hooks';
import type { ProjectBoard } from '@/types/features/projects';

interface BoardsTabsMenuProps {
  board: ProjectBoard;
  projectId: number;
  isBusy: boolean;
}

export function BoardsTabsMenu({ board, projectId, isBusy }: BoardsTabsMenuProps) {
  const dispatch = useAppDispatch();
  const [isDeleting, setIsDeleting] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);

  const isDisabled = isBusy || isDeleting || isRenaming;

  const handleRename = async () => {
    if (isDisabled) return;

    const title = window.prompt('Новое название доски', board.title);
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

  const handleDelete = async () => {
    if (isDisabled) return;
    if (!window.confirm(`Удалить доску «${board.title}»?`)) return;

    setIsDeleting(true);
    try {
      await dispatch(deleteProjectBoard(projectId, board.id));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <span onPointerDown={(e) => e.stopPropagation()}>
      <Dropdown>
        <Button
          isIconOnly
          size="sm"
          variant="ghost"
          aria-label={`Меню доски «${board.title}»`}
          isDisabled={isDisabled}
          className="size-6 shrink-0 transition-opacity duration-150"
        >
          {isDeleting || isRenaming ? (
            <Spinner size="sm" color="current" />
          ) : (
            <EllipsisVertical className="size-4" />
          )}
        </Button>
        <Dropdown.Popover>
          <Dropdown.Menu
            onAction={(key) => {
              if (key === 'rename') {
                void handleRename();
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
