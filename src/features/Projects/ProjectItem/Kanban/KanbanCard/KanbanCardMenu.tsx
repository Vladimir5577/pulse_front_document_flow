'use client';

import { Copy, EllipsisVertical, Pencil, TrashBin, Archive } from '@gravity-ui/icons';
import { Button, Dropdown, Label, Spinner } from '@heroui/react';
import { useState } from 'react';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  archiveBoardCard,
  deleteBoardCard,
  duplicateBoardCard,
  updateBoardCard,
  updateBoardCardTitle,
} from '@/redux/projects/projectsThunkCards';
import type { BoardCard } from '@/types/features/projects';
import { CardColorPalette, normalizeCardBorderColor } from './CardColorPalette';
import { useConfirm, usePrompt } from '@/components/Dialog';

interface KanbanCardMenuProps {
  task: BoardCard;
}

export function KanbanCardMenu({ task }: KanbanCardMenuProps) {
  const dispatch = useAppDispatch();
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isDuplicating, setIsDuplicating] = useState(false);
  const [isUpdatingColor, setIsUpdatingColor] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const confirmDialog = useConfirm();
  const promptDialog = usePrompt();

  const isDisabled = isDeleting || isArchiving || isEditing || isDuplicating || isUpdatingColor;

  const handleMenuOpenChange = (open: boolean) => {
    if (open) {
      const canEditCard = isActionAllowed('card_edit', memberRole);
      const canDeleteCard = isActionAllowed('card_delete', memberRole);
      if (!canEditCard && !canDeleteCard) {
        showRightsDeniedModal(true);
        return;
      }
    }
    setIsMenuOpen(open);
  };

  const handleEdit = async () => {
    if (isDisabled) return;

    const title = await promptDialog({
      title: 'Переименовать задачу',
      label: 'Название задачи',
      defaultValue: task.title,
      confirmLabel: 'Сохранить',
      required: true,
    });
    if (title == null) return;

    const trimmed = title.trim();
    if (!trimmed || trimmed === task.title) return;

    setIsEditing(true);
    try {
      await dispatch(updateBoardCardTitle(task.id, trimmed));
    } finally {
      setIsEditing(false);
    }
  };

  const handleDuplicate = async () => {
    if (isDisabled) return;

    setIsDuplicating(true);
    try {
      await dispatch(duplicateBoardCard(task.id));
    } finally {
      setIsDuplicating(false);
    }
  };

  const handleColorChange = (nextColorId: string) => {
    if (isUpdatingColor) return;
    if (normalizeCardBorderColor(task.borderColor) === nextColorId) return;

    setIsUpdatingColor(true);
    void dispatch(
      updateBoardCard(task.id, { borderColor: nextColorId || null }),
    ).finally(() => {
      setIsUpdatingColor(false);
      // Закрываем после завершения события клика, иначе он «пробивает» на карточку под порталом.
      window.setTimeout(() => setIsMenuOpen(false), 0);
    });
  };

  const handleArchive = async () => {
    const canArchiveCard = isActionAllowed('card_delete', memberRole);
    if (isDisabled) return;
    if (!canArchiveCard) {
      showRightsDeniedModal(true);
      return;
    }

    setIsArchiving(true);
    try {
      await dispatch(archiveBoardCard(task.id));
    } finally {
      setIsArchiving(false);
    }
  };

  const handleDelete = async () => {
    const canDeleteCard = isActionAllowed('card_delete', memberRole);
    if (isDisabled) return;
    if (!canDeleteCard) {
      showRightsDeniedModal(true);
      return;
    }

    const confirmed = await confirmDialog({
      title: 'Удалить задачу?',
      message: `Задача «${task.title}» будет удалена без возможности восстановления.`,
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!confirmed) return;

    setIsDeleting(true);
    try {
      await dispatch(deleteBoardCard(task.id));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <span className="shrink-0" data-kanban-card-menu="" onPointerDown={(e) => e.stopPropagation()}>
      <Dropdown isOpen={isMenuOpen} onOpenChange={handleMenuOpenChange}>
        <Button
          isIconOnly
          aria-label={`Меню задачи «${task.title}»`}
          className="size-6 shrink-0 transition-opacity duration-150"
          isDisabled={isDisabled}
          size="sm"
          variant="ghost"
        >
          {isDeleting || isArchiving || isEditing || isDuplicating || isUpdatingColor ? (
            <Spinner color="current" size="sm" />
          ) : (
            <EllipsisVertical className="size-4" />
          )}
        </Button>
        <Dropdown.Popover
          data-kanban-card-menu-popover
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <Dropdown.Menu
            onAction={(key) => {
              if (key === 'palette-row') return;
              if (key === 'edit') {
                void handleEdit();
              }
              if (key === 'duplicate') {
                void handleDuplicate();
              }
              if (key === 'archive') {
                void handleArchive();
              }
              if (key === 'delete') {
                void handleDelete();
              }
            }}
          >
            <Dropdown.Item id="edit" textValue="Редактировать задачу">
              <Pencil className="size-4" />
              <Label>Переименовать задачу</Label>
            </Dropdown.Item>
            <Dropdown.Item id="duplicate" textValue="Дублировать задачу">
              <Copy className="size-4" />
              <Label>Дублировать задачу</Label>
            </Dropdown.Item>
            <Dropdown.Section>
              <Dropdown.Item
                id="palette-row"
                textValue="Палитра цветов"
                className="min-h-0 p2 cursor-default bg-transparent hover:bg-transparent data-[hovered]:bg-transparent data-[pressed]:scale-100 active:scale-100"
              >
                <CardColorPalette
                  activeColor={task.borderColor}
                  disabled={isUpdatingColor}
                  onSelect={handleColorChange}
                />
              </Dropdown.Item>
            </Dropdown.Section>
            <Dropdown.Item id="archive" textValue="Переместить в архив">
              <Archive className="size-4" />
              <Label>Архивировать задачу</Label>
            </Dropdown.Item>
            <Dropdown.Item id="delete" textValue="Удалить задачу" variant="danger">
              <TrashBin className="size-4 text-danger" />
              <Label>Удалить задачу</Label>
            </Dropdown.Item>
          </Dropdown.Menu>
        </Dropdown.Popover>
      </Dropdown>
    </span>
  );
}
