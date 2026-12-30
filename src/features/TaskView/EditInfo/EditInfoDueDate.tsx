'use client';

import { Input, Label, TextField } from '@heroui/react';
import { useEffect, useState } from 'react';
import { dateFromLocal, dateToLocal, dueDatesEqual, getDefaultDueDateLocal } from '@/features/Projects/utils/taskDates';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { updateBoardCard } from '@/redux/taskView/thunks/cards';
import { InfoFieldLabel } from './components/InfoFieldLabel';
import { InfoFieldRow } from './components/InfoFieldRow';

export function EditInfoDueDate() {
  const dispatch = useAppDispatch();
  const card = useAppSelector((state) => state.taskView.card.data);
  const cardId = useAppSelector((state) => state.taskView.card.cardId);
  const isArchived = card?.isArchived === true;
  const [dueDateInput, setDueDateInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setDueDateInput(dateToLocal(card?.dueDate));
  }, [card, cardId]);

  const handleDueDateBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    if (cardId == null || isSaving || isArchived) return;

    const nextDueDate = dateFromLocal(e.currentTarget.value);
    if (dueDatesEqual(card?.dueDate, nextDueDate)) return;

    setIsSaving(true);
    void (async () => {
      try {
        await dispatch(updateBoardCard(cardId, { dueDate: nextDueDate }));
      } catch {
        setDueDateInput(dateToLocal(card?.dueDate));
      } finally {
        setIsSaving(false);
      }
    })();
  };

  const applyDefaultDueDateForPicker = (input: HTMLInputElement) => {
    if (isArchived || card?.dueDate != null || dueDateInput) return;
    const defaultValue = getDefaultDueDateLocal();
    setDueDateInput(defaultValue);
    input.value = defaultValue;
  };

  return (
    <div>
      <InfoFieldLabel>Срок выполнения</InfoFieldLabel>
      <InfoFieldRow isSaving={isSaving}>
        <TextField className="w-full" name="task-due-date">
          <Label className="sr-only">Срок выполнения</Label>
          <Input
            className="min-w-0 w-full"
            disabled={isArchived}
            type="datetime-local"
            value={dueDateInput}
            variant="secondary"
            onBlur={handleDueDateBlur}
            onClick={(e) => applyDefaultDueDateForPicker(e.currentTarget)}
            onFocus={(e) => applyDefaultDueDateForPicker(e.currentTarget)}
            onChange={(e) => setDueDateInput(e.target.value)}
          />
        </TextField>
      </InfoFieldRow>
    </div>
  );
}
