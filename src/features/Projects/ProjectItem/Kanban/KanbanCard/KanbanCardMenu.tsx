'use client';

import { Copy, EllipsisVertical, Pencil, TrashBin } from '@gravity-ui/icons';
import { Button, Dropdown, Label, Spinner } from '@heroui/react';
import { useState } from 'react';
import { useAppDispatch } from '@/redux/hooks';
import {
  deleteBoardCard,
  duplicateBoardCard,
  updateBoardCardTitle,
} from '@/redux/projects/projectsThunkCards';
import type { BoardCard } from '@/types/features/projects';

interface KanbanCardMenuProps {
  task: BoardCard;
}

export function KanbanCardMenu({ task }: KanbanCardMenuProps) {
  const dispatch = useAppDispatch();
  const [isDeleting, setIsDeleting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isDuplicating, setIsDuplicating] = useState(false);

  const isDisabled = isDeleting || isEditing || isDuplicating;

  const handleEdit = async () => {
    if (isDisabled) return;

    const title = window.prompt('Новое название задачи', task.title);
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

  const handleDelete = async () => {
    if (isDisabled) return;

    const confirmed = window.confirm(`Удалить задачу «${task.title}»?`);
    if (!confirmed) return;

    setIsDeleting(true);
    try {
      await dispatch(deleteBoardCard(task.id));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <span className="shrink-0" data-kanban-card-menu onPointerDown={(e) => e.stopPropagation()}>
      <Dropdown>
        <Button
          isIconOnly
          aria-label={`Меню задачи «${task.title}»`}
          className="size-6 shrink-0 transition-opacity duration-150"
          isDisabled={isDisabled}
          size="sm"
          variant="ghost"
        >
          {isDeleting || isEditing || isDuplicating ? (
            <Spinner color="current" size="sm" />
          ) : (
            <EllipsisVertical className="size-4" />
          )}
        </Button>
        <Dropdown.Popover>
          <Dropdown.Menu
            onAction={(key) => {
              if (key === 'edit') {
                void handleEdit();
              }
              if (key === 'duplicate') {
                void handleDuplicate();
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
