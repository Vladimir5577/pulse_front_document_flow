'use client';

import { Plus } from '@gravity-ui/icons';
import { Spinner } from '@heroui/react';
import { useTheme } from 'next-themes';
import { useState } from 'react';
import { ButtonIcon } from '@/components/ButtonIcon';
import { usePrompt } from '@/components/Dialog';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { cn } from '@/lib/utils';
import { normalizeAppTheme } from '@/lib/theme';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { createBoardColumn } from '@/redux/projects/projectsThunkColumns';

interface AddColumnButtonProps {
  projectId: number;
  boardId: number;
}

export function AddColumnButton({ projectId, boardId }: AddColumnButtonProps) {
  const dispatch = useAppDispatch();
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const promptDialog = usePrompt();
  const [isCreating, setIsCreating] = useState(false);
  const { resolvedTheme, theme } = useTheme();
  const isBalancedLight = normalizeAppTheme(resolvedTheme ?? theme) === 'balanced-light';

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
    void dispatch(createBoardColumn(projectId, boardId, trimmed)).finally(() => {
      setIsCreating(false);
    });
  };

  return (
    <div className="flex h-full min-h-0 w-[300px] shrink-0 flex-col justify-start px-3 pt-5">
      <ButtonIcon
        label="Добавить колонку"
        size="sm"
        variant="ghost"
        isDisabled={isCreating}
        className={cn(
          '-ml-[13.5px] -mt-[13.5px] size-[27px] min-h-[27px] min-w-[27px] shrink-0 rounded-full border p-0',
          isBalancedLight
            ? 'border-[var(--board-control-border)] bg-[oklch(100%_0_0/0.22)] text-[var(--board-control-text)] hover:bg-[oklch(100%_0_0/0.28)]'
            : 'border-foreground/15 bg-foreground/8 text-foreground hover:bg-foreground/12 dark:border-white/25 dark:bg-white/10 dark:text-white dark:hover:bg-white/15',
        )}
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
