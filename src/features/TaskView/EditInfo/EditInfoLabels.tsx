'use client';

import { Xmark } from '@gravity-ui/icons';
import { useState } from 'react';
import { ButtonIcon } from '@/components/ButtonIcon';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { toggleCardLabel } from '@/redux/taskView/thunks/labels';
import type { BoardCardLabel } from '@/types/features/projects';
import { resolveColor } from '@/features/Projects/utils/columnColor';
import { InfoFieldLabel } from './components/InfoFieldLabel';
import { InfoFieldRow } from './components/InfoFieldRow';
import { PopoverAddCardLabel } from './PopoverAddCardLabel';

export function EditInfoLabels() {
  const dispatch = useAppDispatch();
  const labels = useAppSelector((state) => state.taskView.card.data?.labels ?? []);
  const cardId = useAppSelector((state) => state.taskView.card.cardId);
  const boardId = useAppSelector((state) => state.taskView.card.data?.boardId);
  const isArchived = useAppSelector((state) => state.taskView.card.data?.isArchived === true);
  const projectId = useAppSelector((state) => state.taskView.context.projectId);
  const [isSaving, setIsSaving] = useState(false);

  const handleRemove = async (label: BoardCardLabel) => {
    if (cardId == null || boardId == null || projectId == null || isSaving || isArchived) return;

    setIsSaving(true);
    try {
      await dispatch(toggleCardLabel(projectId, boardId, cardId, label));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <InfoFieldLabel>Метки</InfoFieldLabel>
      <InfoFieldRow isSaving={isSaving}>
        {labels.length ? (
          <div className="flex flex-wrap gap-1.5">
            {labels.map((label) => (
              <span
                key={label.id}
                className={`text-background leading-[22px] inline-flex items-center gap-0.5 pl-3 rounded-[calc(var(--radius)*infinity)] text-sm font-medium ${
                  isArchived ? 'pr-3' : ''
                }`}
                style={{ backgroundColor: resolveColor(label.color) }}
              >
                <span className="truncate">{label.name}</span>
                {!isArchived ? (
                  <ButtonIcon
                    label={`Снять метку «${label.name}»`}
                    className="text-inherit min-h-4 min-w-4 max-h-4 max-w-8 shrink-0 hover:bg-transparent"
                    isDisabled={isSaving}
                    size="sm"
                    variant="ghost"
                    onPress={() => void handleRemove(label)}
                  >
                    <Xmark className="size-3.5" />
                  </ButtonIcon>
                ) : null}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-muted text-sm">Нет меток</p>
        )}
      </InfoFieldRow>
      {!isArchived && cardId != null && boardId != null && projectId != null ? (
        <PopoverAddCardLabel
          boardId={boardId}
          cardId={cardId}
          isDisabled={isSaving}
          projectId={projectId}
        />
      ) : null}
    </div>
  );
}
