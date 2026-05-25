'use client';

import type { Key } from '@heroui/react';
import { ListBox, Select } from '@heroui/react';
import { useCallback, useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { updateBoardCard } from '@/redux/projects/projectsThunkCards';
import { InfoFieldLabel } from './components/InfoFieldLabel';
import { InfoFieldRow } from './components/InfoFieldRow';

const PRIORITY_OPTIONS = [
  { id: '', label: 'Не задан' },
  { id: 'low', label: 'Низкий' },
  { id: 'medium', label: 'Средний' },
  { id: 'high', label: 'Высокий' },
] as const;

function normalizePriority(value: string | null | undefined): string {
  return value ?? '';
}

export function EditInfoPriority() {
  const dispatch = useAppDispatch();
  const card = useAppSelector((state) => state.projects.cardView.data);
  const cardId = useAppSelector((state) => state.projects.cardView.cardId);
  const [priority, setPriority] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setPriority(normalizePriority(card?.priority));
  }, [card, cardId]);

  const revertPriority = useCallback(() => {
    setPriority(normalizePriority(card?.priority));
  }, [card]);

  const handlePriorityChange = (key: Key | null) => {
    if (cardId == null || isSaving) return;

    const nextPriority = key == null ? '' : String(key);
    if (normalizePriority(card?.priority) === nextPriority) return;

    setPriority(nextPriority);
    setIsSaving(true);
    void (async () => {
      try {
        await dispatch(updateBoardCard(cardId, { priority: nextPriority || null }));
      } catch {
        revertPriority();
      } finally {
        setIsSaving(false);
      }
    })();
  };

  return (
    <div>
      <InfoFieldLabel>Приоритет</InfoFieldLabel>
      <InfoFieldRow isSaving={isSaving}>
        <Select
          aria-label="Приоритет"
          className="w-full"
          isDisabled={isSaving}
          placeholder="Не задан"
          value={priority}
          variant="secondary"
          onChange={handlePriorityChange}
        >
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              {PRIORITY_OPTIONS.map((option) => (
                <ListBox.Item key={option.id || 'none'} id={option.id} textValue={option.label}>
                  {option.label}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>
      </InfoFieldRow>
    </div>
  );
}
