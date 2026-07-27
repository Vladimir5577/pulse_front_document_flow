'use client';

import { CircleCheck, CircleCheckFill } from '@gravity-ui/icons';
import { Spinner } from '@heroui/react';
import { useMemo, useState } from 'react';

import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { cn, formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { completeBoardCard } from '@/redux/projects/projectsThunkCards';
import type { BoardCardDetail } from '@/types/features/projects';

export interface EditCompletionProps {
  card: BoardCardDetail | null;
  cardId: number | null;
}

export function EditCompletion({ card, cardId }: EditCompletionProps) {
  const dispatch = useAppDispatch();
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const [isToggling, setIsToggling] = useState(false);

  const isCompleted = card?.completedAt != null;

  const completeButtonTitle = useMemo(
    () =>
      isCompleted
        ? `Задача выполнена, ${formatDateTimeHumanized(card?.completedAt ?? null)}`
        : 'Отметить выполненной',
    [card?.completedAt, isCompleted],
  );

  const handleToggleComplete = async () => {
    if (cardId == null || isToggling) return;
    if (!isActionAllowed('card_edit', memberRole)) {
      showRightsDeniedModal(true);
      return;
    }

    setIsToggling(true);
    try {
      await dispatch(completeBoardCard(cardId));
    } finally {
      setIsToggling(false);
    }
  };

  if (cardId == null) {
    return null;
  }

  return (
    <button
      type="button"
      aria-busy={isToggling}
      aria-label={isCompleted ? 'Снять отметку выполнения' : 'Отметить выполненной'}
      className={cn(
        'mt-1.5 inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md',
        isToggling && 'pointer-events-none',
        isCompleted ? 'text-success' : 'text-muted hover:text-foreground',
      )}
      data-kanban-edit-complete-trigger=""
      title={completeButtonTitle}
      onClick={() => void handleToggleComplete()}
    >
      {isToggling ? (
        <Spinner aria-label="Сохранение" color="accent" size="md" />
      ) : isCompleted ? (
        <CircleCheckFill className="size-6" />
      ) : (
        <CircleCheck aria-hidden className="size-6" />
      )}
    </button>
  );
}
