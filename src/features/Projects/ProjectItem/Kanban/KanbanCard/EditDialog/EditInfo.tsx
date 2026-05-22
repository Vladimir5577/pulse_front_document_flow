'use client';

import type { Key } from '@heroui/react';
import { Avatar, Chip, Input, Label, ListBox, Select, TextField } from '@heroui/react';
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react';
import { formatDateTime } from '@/lib/utils';
import type { BoardCardDetail } from '@/types/features/projects';

export interface EditInfoPatch {
  priority?: string | null;
  dueDate?: string | null;
  borderColor?: string | null;
}

export interface EditInfoHandle {
  hasChanges: () => boolean;
  getPatch: () => EditInfoPatch;
  markClean: () => void;
}

interface EditInfoProps {
  ref?: Ref<EditInfoHandle>;
  card: BoardCardDetail | null;
  cardId: number | null;
  disabled?: boolean;
  onHasChangesChange?: () => void;
}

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
  { id: 'dark', label: 'Тёмный' },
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
  if (!value.trim()) return null;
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

export function EditInfo({ ref, card, cardId, disabled, onHasChangesChange }: EditInfoProps) {
  const [priority, setPriority] = useState('');
  const [dueDateInput, setDueDateInput] = useState('');
  const [borderColor, setBorderColor] = useState('');
  const dirtyRef = useRef(false);
  const prevHasChangesRef = useRef(false);

  useEffect(() => {
    dirtyRef.current = false;
  }, [cardId]);

  useEffect(() => {
    if (!card) {
      setPriority('');
      setDueDateInput('');
      setBorderColor('');
      return;
    }
    if (!dirtyRef.current) {
      setPriority(normalizePriority(card.priority));
      setDueDateInput(toDatetimeLocalValue(card.dueDate));
      setBorderColor(normalizeBorderColor(card.borderColor));
    }
  }, [card]);

  const getPatch = useCallback((): EditInfoPatch => {
    const patch: EditInfoPatch = {};
    if (!card) return patch;

    const nextPriority = priority || null;
    if (normalizePriority(card.priority) !== priority) {
      patch.priority = nextPriority;
    }

    const nextDueDate = fromDatetimeLocalValue(dueDateInput);
    if (!dueDatesEqual(card.dueDate, nextDueDate)) {
      patch.dueDate = nextDueDate;
    }

    const nextBorderColor = borderColor || null;
    if (normalizeBorderColor(card.borderColor) !== borderColor) {
      patch.borderColor = nextBorderColor;
    }

    return patch;
  }, [borderColor, card, dueDateInput, priority]);

  const getHasChanges = useCallback(() => Object.keys(getPatch()).length > 0, [getPatch]);

  const markClean = useCallback(() => {
    dirtyRef.current = false;
  }, []);

  useImperativeHandle(ref, () => ({ hasChanges: getHasChanges, getPatch, markClean }), [
    getHasChanges,
    getPatch,
    markClean,
  ]);

  useEffect(() => {
    const hasChanges = getHasChanges();
    if (hasChanges !== prevHasChangesRef.current) {
      prevHasChangesRef.current = hasChanges;
      onHasChangesChange?.();
    }
  }, [getHasChanges, onHasChangesChange]);

  const markDirty = () => {
    dirtyRef.current = true;
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <InfoFieldLabel>Цвет карточки</InfoFieldLabel>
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
                disabled={disabled}
                className={`flex size-8 items-center justify-center rounded-full border-2 transition-colors ${
                  isSelected ? 'border-accent' : 'border-separator hover:border-default'
                } ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
                onClick={() => {
                  if (disabled) return;
                  markDirty();
                  setBorderColor(option.id);
                }}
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
      </div>

      <div>
        <InfoFieldLabel>Приоритет</InfoFieldLabel>
        <Select
          aria-label="Приоритет"
          className="w-full"
          isDisabled={disabled}
          placeholder="Не задан"
          value={priority}
          variant="secondary"
          onChange={(key: Key | null) => {
            markDirty();
            setPriority(key == null ? '' : String(key));
          }}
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
      </div>

      <div>
        <InfoFieldLabel>Срок</InfoFieldLabel>
        <TextField className="w-full" name="task-due-date">
          <Label className="sr-only">Срок выполнения</Label>
          <Input
            disabled={disabled}
            type="datetime-local"
            value={dueDateInput}
            variant="secondary"
            onChange={(e) => {
              markDirty();
              setDueDateInput(e.target.value);
            }}
          />
        </TextField>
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
