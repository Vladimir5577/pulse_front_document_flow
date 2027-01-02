'use client';

import { CircleCheck, CircleCheckFill } from '@gravity-ui/icons';
import { Button, Spinner, Tooltip } from '@heroui/react';
import { useMemo, useState } from 'react';

import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { cn, formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { completeBoardCard } from '@/redux/taskView/thunks/cards';
import type { BoardCardDetail } from '@/types/features/projects';

export interface EditCompletionProps {
  card: BoardCardDetail | null;
  cardId: number | null;
}

export function EditCompletion({ card, cardId }: EditCompletionProps) {
  const dispatch = useAppDispatch();
  const memberRole = useAppSelector((state) => state.taskView.context.memberRole);
  const [isToggling, setIsToggling] = useState(false);

  const isCompleted = card?.completedAt != null;
  const isArchived = card?.isArchived === true;

  const completeButtonTitle = useMemo(
    () =>
      isCompleted
        ? `Задача выполнена, ${formatDateTimeHumanized(card?.completedAt ?? null)}`
        : 'Отметить выполненной',
    [card?.completedAt, isCompleted],
  );

  const handleToggleComplete = async () => {
    if (cardId == null || isToggling || isArchived) return;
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
    <Tooltip delay={300}>
      <Button
        aria-busy={isToggling}
        aria-label={isCompleted ? 'Снять отметку выполнения' : 'Отметить выполненной'}
        className={cn(
          // h-7 = высота бейджа статуса (text-sm + py-1), size="sm" даёт h-9/md:h-8.
          'h-7 shrink-0',
          isToggling && 'pointer-events-none',
          // У Button нет варианта success — повторяем danger на токенах success.
          isCompleted &&
            '[--button-bg:var(--success)] [--button-bg-hover:var(--success-hover)] [--button-bg-pressed:var(--success-hover)] [--button-fg:var(--success-foreground)]',
        )}
        isDisabled={isArchived}
        size="sm"
        variant="tertiary"
        onPress={() => void handleToggleComplete()}
      >
        {isToggling ? (
          // size-3: иконки в .button получают -mx-0.5, спиннер — нет, так ширина не скачет.
          <Spinner aria-label="Сохранение" className="size-3" color="current" size="sm" />
        ) : isCompleted ? (
          <CircleCheckFill className="size-4" />
        ) : (
          <CircleCheck aria-hidden className="size-4" />
        )}
        Выполнено
      </Button>
      <Tooltip.Content>{completeButtonTitle}</Tooltip.Content>
    </Tooltip>
  );
}
