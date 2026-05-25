'use client';

import type { Key } from '@heroui/react';
import { Avatar, Chip, Input, Label, ListBox, Select, Spinner, TextField } from '@heroui/react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useAppDispatch } from '@/redux/hooks';
import { updateBoardCard } from '@/redux/projects/projectsThunkCards';
import { formatDateTime } from '@/lib/utils';
import type { BoardCardDetail } from '@/types/features/projects';

interface EditInfoProps {
  card: BoardCardDetail | null;
  cardId: number | null;
}

type SavingField = 'borderColor' | 'priority' | 'dueDate';

const PRIORITY_OPTIONS = [
  { id: '', label: 'Не задан' },
  { id: 'low', label: 'Низкий' },
  { id: 'medium', label: 'Средний' },
  { id: 'high', label: 'Высокий' },
] as const;

const BORDER_COLORS = [
  { id: '', label: 'Без цвета' },
  { id: 'primary', label: 'Синий' },
  { id: 'success', label: 'Зелёный' },
  { id: 'warning', label: 'Жёлтый' },
  { id: 'danger', label: 'Красный' },
  { id: 'info', label: 'Голубой' },
  { id: 'dark', label: 'Контрастный' },
] as const;

const BORDER_COLOR_SWATCH: Record<string, string> = {
  primary: 'var(--color-accent)',
  success: 'var(--color-success)',
  warning: 'var(--color-warning)',
  danger: 'var(--color-danger)',
  info: 'var(--chart-4)',
  dark: 'var(--surface-foreground)',
};

function normalizePriority(value: string | null | undefined): string {
  return value ?? '';
}

function normalizeBorderColor(value: string | null | undefined): string {
  return value ?? '';
}

function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function fromDatetimeLocalValue(value: string): string | null {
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

function formatAuthor(card: BoardCardDetail | null): string {
  const author = card?.createdBy;
  if (!author) return '—';
  const name = [author.lastname, author.firstname].filter(Boolean).join(' ');
  return name || '—';
}

function InfoFieldLabel({ children }: { children: ReactNode }) {
  return (
    <span className="text-muted mb-1.5 block text-xs font-medium tracking-wide uppercase">
      {children}
    </span>
  );
}

function InfoFieldRow({ isSaving, children }: { isSaving: boolean; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <div className="min-w-0 flex-1">{children}</div>
      {isSaving && <Spinner aria-label="Сохранение" color="accent" size="sm" />}
    </div>
  );
}

export function EditInfo({ card, cardId }: EditInfoProps) {
  const dispatch = useAppDispatch();
  const [priority, setPriority] = useState('');
  const [dueDateInput, setDueDateInput] = useState('');
  const [borderColor, setBorderColor] = useState('');
  const [savingField, setSavingField] = useState<SavingField | null>(null);

  useEffect(() => {
    if (!card) {
      setPriority('');
      setDueDateInput('');
      setBorderColor('');
      return;
    }

    setPriority(normalizePriority(card.priority));
    setDueDateInput(toDatetimeLocalValue(card.dueDate));
    setBorderColor(normalizeBorderColor(card.borderColor));
  }, [card, cardId]);

  const revertFromCard = useCallback(() => {
    if (!card) {
      setPriority('');
      setDueDateInput('');
      setBorderColor('');
      return;
    }

    setPriority(normalizePriority(card.priority));
    setDueDateInput(toDatetimeLocalValue(card.dueDate));
    setBorderColor(normalizeBorderColor(card.borderColor));
  }, [card]);

  const saveField = useCallback(
    async (field: SavingField, patch: Parameters<typeof updateBoardCard>[1]) => {
      if (cardId == null) return;

      setSavingField(field);
      try {
        await dispatch(updateBoardCard(cardId, patch));
      } catch {
        revertFromCard();
      } finally {
        setSavingField(null);
      }
    },
    [cardId, dispatch, revertFromCard],
  );

  const handleBorderColorChange = (nextBorderColor: string) => {
    if (cardId == null || savingField != null) return;
    if (normalizeBorderColor(card?.borderColor) === nextBorderColor) return;

    setBorderColor(nextBorderColor);
    void saveField('borderColor', { borderColor: nextBorderColor || null });
  };

  const handlePriorityChange = (key: Key | null) => {
    if (cardId == null || savingField != null) return;

    const nextPriority = key == null ? '' : String(key);
    if (normalizePriority(card?.priority) === nextPriority) return;

    setPriority(nextPriority);
    void saveField('priority', { priority: nextPriority || null });
  };

  const handleDueDateChange = (value: string) => {
    if (cardId == null || savingField != null) return;

    const nextDueDate = fromDatetimeLocalValue(value);
    if (dueDatesEqual(card?.dueDate, nextDueDate)) return;

    setDueDateInput(value);
    void saveField('dueDate', { dueDate: nextDueDate });
  };

  const isSavingBorderColor = savingField === 'borderColor';
  const isSavingPriority = savingField === 'priority';
  const isSavingDueDate = savingField === 'dueDate';

  return (
    <div className="flex flex-col gap-4">
      <div>
        <InfoFieldLabel>Цвет карточки</InfoFieldLabel>
        <InfoFieldRow isSaving={isSavingBorderColor}>
          <div className="flex flex-wrap items-center gap-2">
            {BORDER_COLORS.map((option) => {
              const isSelected = borderColor === option.id;
              const swatchColor = option.id ? BORDER_COLOR_SWATCH[option.id] : undefined;
              return (
                <button
                  key={option.id || 'none'}
                  type="button"
                  aria-label={option.label}
                  aria-pressed={isSelected}
                  disabled={savingField != null}
                  title={option.label}
                  className={`flex size-8 items-center justify-center rounded-full border-2 transition-colors ${
                    isSelected ? 'border-accent' : 'border-separator hover:border-default'
                  } ${savingField != null ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
                  onClick={() => handleBorderColorChange(option.id)}
                >
                  {option.id ? (
                    <span
                      className="size-5 rounded-full"
                      style={{ backgroundColor: swatchColor }}
                    />
                  ) : (
                    <span className="text-muted text-xs">✕</span>
                  )}
                </button>
              );
            })}
          </div>
        </InfoFieldRow>
      </div>

      <div>
        <InfoFieldLabel>Приоритет</InfoFieldLabel>
        <InfoFieldRow isSaving={isSavingPriority}>
          <Select
            aria-label="Приоритет"
            className="w-full"
            isDisabled={savingField != null}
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

      <div>
        <InfoFieldLabel>Срок</InfoFieldLabel>
        <InfoFieldRow isSaving={isSavingDueDate}>
          <TextField className="w-full" name="task-due-date">
            <Label className="sr-only">Срок выполнения</Label>
            <Input
              disabled={savingField != null}
              type="datetime-local"
              value={dueDateInput}
              variant="secondary"
              onChange={(e) => handleDueDateChange(e.target.value)}
            />
          </TextField>
        </InfoFieldRow>
      </div>

      <div>
        <InfoFieldLabel>Исполнители</InfoFieldLabel>
        {card?.assignees.length ? (
          <div className="flex flex-wrap items-center gap-2">
            {card.assignees.map((assignee) => (
              <span key={assignee.id} className="inline-flex items-center gap-1.5 text-sm">
                <Avatar className="size-6" size="sm">
                  <Avatar.Fallback>{assignee.name[0]}</Avatar.Fallback>
                </Avatar>
                {assignee.name}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-muted text-sm">Не назначены</p>
        )}
      </div>

      <div>
        <InfoFieldLabel>Метки</InfoFieldLabel>
        {card?.labels.length ? (
          <div className="flex flex-wrap gap-1.5">
            {card.labels.map((label) => (
              <Chip key={label.id} size="sm" variant="secondary">
                {label.name}
              </Chip>
            ))}
          </div>
        ) : (
          <p className="text-muted text-sm">Нет меток</p>
        )}
      </div>

      <div className="border-separator flex flex-col gap-2 border-t pt-4">
        <div className="flex gap-2 text-sm">
          <span className="text-muted shrink-0">Автор:</span>
          <span>{formatAuthor(card)}</span>
        </div>
        <div className="flex gap-2 text-sm">
          <span className="text-muted shrink-0">Создана:</span>
          <span>{formatDateTime(card?.createdAt)}</span>
        </div>
        <div className="flex gap-2 text-sm">
          <span className="text-muted shrink-0">Изменена:</span>
          <span>{formatDateTime(card?.updatedAt)}</span>
        </div>
      </div>
    </div>
  );
}
