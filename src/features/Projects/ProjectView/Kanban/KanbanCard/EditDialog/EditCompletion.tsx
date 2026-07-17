'use client';

import { CircleCheck, CircleCheckFill } from '@gravity-ui/icons';
import { Spinner } from '@heroui/react';
import { useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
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
    <ButtonIcon
      label={isCompleted ? 'Снять отметку выполнения' : 'Отметить выполненной'}
      tooltip={completeButtonTitle}
      variant="ghost"
      size="lg"
      isDisabled={isToggling}
      className={cn(
        '-mt-1.5 shrink-0',
        isCompleted ? 'text-success' : 'text-muted hover:text-foreground',
      )}
      data-kanban-edit-complete-trigger=""
      onPress={() => void handleToggleComplete()}
    >
      {isToggling ? (
        <Spinner aria-label="Сохранение" color="accent" size="md" />
      ) : isCompleted ? (
        <CircleCheckFill className="size-4.5" />
      ) : (
        <CircleCheck aria-hidden className="size-4.5" />
      )}
    </ButtonIcon>
  );
}
