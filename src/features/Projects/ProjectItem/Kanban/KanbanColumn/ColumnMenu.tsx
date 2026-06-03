'use client';

import { Ellipsis, Pencil, TrashBin } from '@gravity-ui/icons';
import { Button, Dropdown, Label, Tooltip } from '@heroui/react';
import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { deleteBoardColumn, patchBoardColumn } from '@/redux/projects/projectsThunkColumns';
import type { BoardColumn } from '@/types/features/projects';
import { ColumnColorPalette } from './ColumnColorPalette';

interface ColumnMenuProps {
  column: BoardColumn;
  onPendingChange?: (isPending: boolean) => void;
}

export function ColumnMenu({ column, onPendingChange }: ColumnMenuProps) {
  const dispatch = useAppDispatch();
  const projectId = useAppSelector((state) => state.projects.view.data?.id ?? null);
  const boardId = useAppSelector((state) => state.projects.boardView.data?.id ?? null);

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isUpdatingColor, setIsUpdatingColor] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const isPending = isUpdatingColor || isRenaming || isDeleting;

  useEffect(() => {
    onPendingChange?.(isPending);
  }, [isPending, onPendingChange]);

  const handleColorChange = (nextColor: string) => {
    if (projectId == null || boardId == null || isUpdatingColor) return;
    if (column.headerColor === nextColor) return;

    setIsUpdatingColor(true);
    void dispatch(
      patchBoardColumn(column.id, {
        projectId,
        boardId,
        headerColor: nextColor,
      }),
    ).finally(() => {
      setIsUpdatingColor(false);
      setIsMenuOpen(false);
    });
  };

  const handleRenameColumn = () => {
    if (projectId == null || boardId == null || isRenaming) return;

    const title = window.prompt('Новое название колонки', column.title);
    if (title == null) return;

    const trimmed = title.trim();
    if (!trimmed || trimmed === column.title) return;

    setIsRenaming(true);
    void dispatch(
      patchBoardColumn(column.id, {
        projectId,
        boardId,
        title: trimmed,
      }),
    ).finally(() => {
      setIsRenaming(false);
      setIsMenuOpen(false);
    });
  };

  const handleDeleteColumn = () => {
    if (projectId == null || boardId == null || isDeleting) return;
    if (!window.confirm(`Удалить колонку «${column.title}»?`)) return;

    setIsDeleting(true);
    void dispatch(deleteBoardColumn(projectId, boardId, column.id)).finally(() => {
      setIsDeleting(false);
      setIsMenuOpen(false);
    });
  };

  return (
    <Dropdown isOpen={isMenuOpen} onOpenChange={setIsMenuOpen}>
      <Tooltip delay={300}>
        <Button
          isIconOnly
          aria-label="Еще"
          size="sm"
          variant="primary"
          className="ml-1 h-[25px] w-[25px]"
          isDisabled={isPending}
        >
          <Ellipsis />
        </Button>
        <Tooltip.Content>Параметры столбца</Tooltip.Content>
      </Tooltip>
      <Dropdown.Popover>
        <Dropdown.Menu aria-label="Column options">
          <Dropdown.Item id="rename" textValue="Переименовать" onPress={handleRenameColumn}>
            <Pencil className="size-4" />
            <Label>Переименовать столбец</Label>
          </Dropdown.Item>
          <Dropdown.Section>
            <Dropdown.Item
              id="palette-row"
              textValue="Палитра цветов"
              className="min-h-0 p2 cursor-default bg-transparent hover:bg-transparent data-[hovered]:bg-transparent data-[pressed]:scale-100 active:scale-100"
            >
              <ColumnColorPalette
                activeColor={column.headerColor}
                disabled={isUpdatingColor}
                onSelect={handleColorChange}
              />
            </Dropdown.Item>
          </Dropdown.Section>
          <Dropdown.Item id="delete" textValue="Удалить" onPress={handleDeleteColumn}>
            <TrashBin className="size-4 text-danger" />
            <Label className="text-danger">Удалить столбец</Label>
          </Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}
