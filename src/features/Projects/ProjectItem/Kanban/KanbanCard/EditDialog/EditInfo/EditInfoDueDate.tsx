'use client';

import { Input, Label, TextField } from '@heroui/react';
import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { updateBoardCard } from '@/redux/projects/projectsThunkCards';
import { InfoFieldLabel } from './components/InfoFieldLabel';
import { InfoFieldRow } from './components/InfoFieldRow';

function dateToLocal(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function dateFromLocal(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function dueDatesEqual(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return new Date(a).getTime() === new Date(b).getTime();
}

export function EditInfoDueDate() {
  const dispatch = useAppDispatch();
  const card = useAppSelector((state) => state.projects.cardView.data);
  const cardId = useAppSelector((state) => state.projects.cardView.cardId);
  const [dueDateInput, setDueDateInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setDueDateInput(dateToLocal(card?.dueDate));
  }, [card, cardId]);

  const handleDueDateBlur = () => {
    if (cardId == null || isSaving) return;

    const nextDueDate = dateFromLocal(dueDateInput);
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

  return (
    <div>
      <InfoFieldLabel>Срок</InfoFieldLabel>
      <InfoFieldRow isSaving={isSaving}>
        <TextField className="w-full" name="task-due-date">
          <Label className="sr-only">Срок выполнения</Label>
          <Input
            className="min-w-0 w-full"
            type="datetime-local"
            value={dueDateInput}
            variant="secondary"
            onBlur={handleDueDateBlur}
            onChange={(e) => setDueDateInput(e.target.value)}
          />
        </TextField>
      </InfoFieldRow>
    </div>
  );
}
