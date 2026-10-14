'use client';

import { Input, Label, TextField } from '@heroui/react';
import { useEffect, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { updateBoardCard } from '@/redux/taskView/thunks/cards';
import { InfoFieldLabel } from './components/InfoFieldLabel';
import { InfoFieldRow } from './components/InfoFieldRow';

function dateToLocal(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function getDefaultDueDateLocal(): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(8, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T08:00`;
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
  const card = useAppSelector((state) => state.taskView.card.data);
  const cardId = useAppSelector((state) => state.taskView.card.cardId);
  const [dueDateInput, setDueDateInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const isEditing = useRef(false);

  useEffect(() => {
    isEditing.current = false;
  }, [cardId]);

  useEffect(() => {
    if (!isEditing.current) setDueDateInput(dateToLocal(card?.dueDate));
  }, [card?.dueDate, cardId]);

  const handleDueDateBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    isEditing.current = false;
    if (cardId == null || isSaving) return;

    const submittedValue = e.currentTarget.value;
    const nextDueDate = dateFromLocal(submittedValue);
    if (dueDatesEqual(card?.dueDate, nextDueDate)) return;

    setIsSaving(true);
    void (async () => {
      try {
        await dispatch(updateBoardCard(cardId, { dueDate: nextDueDate }));
      } catch {
        setDueDateInput((current) =>
          !isEditing.current && current === submittedValue ? dateToLocal(card?.dueDate) : current,
        );
      } finally {
        setIsSaving(false);
      }
    })();
  };

  const applyDefaultDueDateForPicker = (input: HTMLInputElement) => {
    if (card?.dueDate != null || dueDateInput) return;
    const defaultValue = getDefaultDueDateLocal();
    isEditing.current = true;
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
            type="datetime-local"
            value={dueDateInput}
            variant="secondary"
            onBlur={handleDueDateBlur}
            onClick={(e) => applyDefaultDueDateForPicker(e.currentTarget)}
            onFocus={(e) => applyDefaultDueDateForPicker(e.currentTarget)}
            onChange={(e) => {
              // Флаг — только от настоящей правки: фокус без правки не должен
              // мешать Mercure обновить поле (иначе blur вернёт старый срок).
              isEditing.current = true;
              setDueDateInput(e.target.value);
            }}
          />
        </TextField>
      </InfoFieldRow>
    </div>
  );
}
