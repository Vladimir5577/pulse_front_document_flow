'use client';

import { Plus } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import { useState } from 'react';
import { useAppDispatch } from '@/redux/hooks';
import { createBoardColumn } from '@/redux/projects/projectsThunkColumns';

interface AddColumnButtonProps {
  projectId: number;
  boardId: number;
}

export function AddColumnButton({ projectId, boardId }: AddColumnButtonProps) {
  const dispatch = useAppDispatch();
  const [isCreating, setIsCreating] = useState(false);

  const handleAddColumn = () => {
    if (isCreating) return;

    const title = window.prompt('Название колонки', 'Новая колонка');
    if (title == null) return;

    const trimmed = title.trim();
    if (!trimmed) return;

    setIsCreating(true);
    void dispatch(createBoardColumn(projectId, boardId, trimmed)).finally(() => {
      setIsCreating(false);
    });
  };

  return (
    <div className="flex h-full min-h-0 w-[300px] shrink-0 flex-col justify-start pt-5">
      <Button
        className="px-7"
        isDisabled={isCreating}
        variant="secondary"
        onPress={handleAddColumn}
      >
        {isCreating ? <Spinner color="current" size="sm" /> : <Plus className="size-4 shrink-0" />}
        Добавить колонку
      </Button>
    </div>
  );
}
