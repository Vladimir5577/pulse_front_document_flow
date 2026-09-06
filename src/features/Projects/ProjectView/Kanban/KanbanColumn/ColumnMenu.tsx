'use client';

import { EllipsisVertical, Pencil, TrashBin } from '@gravity-ui/icons';
import { Dropdown, Label, Spinner } from '@heroui/react';
import { useState } from 'react';
import { ButtonIcon } from '@/components/ButtonIcon';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { deleteBoardColumn, patchBoardColumn } from '@/redux/projects/thunks/columns';
import type { BoardColumn } from '@/types/features/projects';
import { ColumnColorPalette } from './ColumnColorPalette';
import { useConfirm, usePrompt } from '@/components/Dialog';

interface ColumnMenuProps {
  column: BoardColumn;
}

export function ColumnMenu({ column }: ColumnMenuProps) {
  const dispatch = useAppDispatch();
  const projectId = useAppSelector((state) => state.projects.view.data?.id ?? null);
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const boardId = useAppSelector((state) => state.projects.boardView.data?.id ?? null);
  const confirmDialog = useConfirm();
  const promptDialog = usePrompt();

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const canDeleteColumn = isActionAllowed('column_delete', memberRole);
  const [isUpdatingColor, setIsUpdatingColor] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const isPending = isUpdatingColor || isRenaming || isDeleting;

  const handleMenuOpenChange = (open: boolean) => {
    if (open) {
      const canEditColumn = isActionAllowed('column_edit', memberRole);
      const canDeleteColumn = isActionAllowed('column_delete', memberRole);
      if (!canEditColumn && !canDeleteColumn) {
        showRightsDeniedModal(true);
        return;
      }
    }
    setIsMenuOpen(open);
  };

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
    )
      .catch(() => {
        // apiFetch уже показал тост; без catch это уходило в unhandledrejection
      })
      .finally(() => {
        setIsUpdatingColor(false);
        setIsMenuOpen(false);
      });
  };

  const handleRenameColumn = async () => {
    if (projectId == null || boardId == null || isRenaming) return;

    const title = await promptDialog({
      title: 'Переименовать колонку',
      label: 'Название колонки',
      defaultValue: column.title,
      confirmLabel: 'Сохранить',
      required: true,
    });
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
    )
      .catch(() => {
        // apiFetch уже показал тост; без catch это уходило в unhandledrejection
      })
      .finally(() => {
        setIsRenaming(false);
        setIsMenuOpen(false);
      });
  };

  const handleDeleteColumn = async () => {
    if (projectId == null || boardId == null || isDeleting) return;
    // Второй рубеж (FE-45): пункт скрыт без права, но если он всё же вызван —
    // закрываем меню, иначе дропдаун повиснет поверх модалки отказа.
    if (!canDeleteColumn) {
      setIsMenuOpen(false);
      showRightsDeniedModal(true);
      return;
    }
    const confirmed = await confirmDialog({
      title: 'Удалить колонку?',
      message: `Колонка «${column.title}» будет удалены без возможности восстановления.`,
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!confirmed) return;

    setIsDeleting(true);
    void dispatch(deleteBoardColumn(projectId, boardId, column.id))
      .catch(() => {
        // apiFetch уже показал тост; без catch это уходило в unhandledrejection
      })
      .finally(() => {
        setIsDeleting(false);
        setIsMenuOpen(false);
      });
  };

  return (
    <Dropdown isOpen={isMenuOpen} onOpenChange={handleMenuOpenChange}>
      <ButtonIcon
        label="Еще"
        tooltip="Параметры колонки"
        size="sm"
        variant="ghost"
        className="ml-1 size-[25px] min-h-[25px] min-w-[25px] bg-transparent hover:bg-foreground/5"
        isDisabled={isPending}
      >
        {isPending ? (
          <Spinner aria-label="Сохранение" color="current" size="sm" />
        ) : (
          <EllipsisVertical className="size-4" />
        )}
      </ButtonIcon>
      <Dropdown.Popover className="min-w-[270px] rounded-xl">
        <Dropdown.Menu aria-label="Column options">
          <Dropdown.Item id="rename" textValue="Переименовать" onPress={handleRenameColumn}>
            <Pencil className="size-4" />
            <Label>Переименовать колонку</Label>
          </Dropdown.Item>
          <Dropdown.Section>
            <Dropdown.Item
              id="palette-row"
              textValue="Палитра цветов"
              className="min-h-0 p2 cursor-default bg-transparent hover:bg-transparent data-[hovered]:bg-transparent data-[pressed]:scale-100 active:scale-100"
            >
              <div className="flex flex-col">
                <span className="text-muted text-[10px] font-semibold tracking-wider uppercase">
                  Цвет колонки
                </span>
                <ColumnColorPalette
                  activeColor={column.headerColor}
                  disabled={isUpdatingColor}
                  onSelect={handleColorChange}
                />
              </div>
            </Dropdown.Item>
          </Dropdown.Section>
          {canDeleteColumn ? (
            <Dropdown.Item id="delete" textValue="Удалить" onPress={handleDeleteColumn}>
              <TrashBin className="size-4 text-danger" />
              <Label className="text-danger">Удалить колонку</Label>
            </Dropdown.Item>
          ) : null}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}
