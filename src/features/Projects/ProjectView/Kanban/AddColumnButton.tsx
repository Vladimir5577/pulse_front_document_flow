'use client';

import { Plus } from '@gravity-ui/icons';
import { Spinner } from '@heroui/react';
import { useState } from 'react';
import { ButtonIcon } from '@/components/ButtonIcon';
import { usePrompt } from '@/components/Dialog';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { createBoardColumn } from '@/redux/projects/thunks/columns';

interface AddColumnButtonProps {
  projectId: number;
  boardId: number;
}

export function AddColumnButton({ projectId, boardId }: AddColumnButtonProps) {
  const dispatch = useAppDispatch();
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const promptDialog = usePrompt();
  const [isCreating, setIsCreating] = useState(false);

  const handleAddColumn = async () => {
    if (isCreating) return;
    if (!isActionAllowed('column_add', memberRole)) {
      showRightsDeniedModal(true);
      return;
    }

    const title = await promptDialog({
      title: 'Добавить колонку',
      label: 'Название колонки',
      defaultValue: 'Новая колонка',
      confirmLabel: 'Добавить',
      required: true,
    });
    if (title == null) return;

    const trimmed = title.trim();
    if (!trimmed) return;

    setIsCreating(true);
    void dispatch(createBoardColumn(projectId, boardId, trimmed))
      .catch(() => {
        // apiFetch уже показал тост; без catch это уходило в unhandledrejection
      })
      .finally(() => {
        setIsCreating(false);
      });
  };

  return (
    <div className="mt-2 shrink-0 pt-2.5" id="tour-kanban-add-column">
      <ButtonIcon
        label="Добавить колонку"
        size="sm"
        variant="ghost"
        isDisabled={isCreating}
        className="kanban-add-column-btn size-[27px] min-h-[27px] min-w-[27px] rounded-full border border-foreground/15 bg-foreground/8 p-0 text-foreground hover:bg-foreground/12"
        onPress={() => void handleAddColumn()}
      >
        {isCreating ? (
          <Spinner aria-label="Создание колонки" color="current" size="sm" />
        ) : (
          <Plus className="size-[15px]" />
        )}
      </ButtonIcon>
    </div>
  );
}
