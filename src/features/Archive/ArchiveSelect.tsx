'use client';

import type { Key } from '@heroui/react';
import { Label, ListBox, Select } from '@heroui/react';

type ArchiveSelectProps = {
  label: string;
  value: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  /** Пункт «пусто» сверху списка — «Все», «Не указан» и т. п. */
  emptyLabel?: string;
  onChange: (value: string) => void;
  className?: string;
  isDisabled?: boolean;
};

const EMPTY_KEY = '__empty';

export function ArchiveSelect({
  label,
  value,
  options,
  emptyLabel,
  onChange,
  className = 'w-full',
  isDisabled,
}: ArchiveSelectProps) {
  return (
    <Select
      className={className}
      placeholder={emptyLabel ?? 'Выберите'}
      value={value || (emptyLabel ? EMPTY_KEY : null)}
      isDisabled={isDisabled}
      onChange={(next: Key | null) => onChange(next && next !== EMPTY_KEY ? String(next) : '')}
      aria-label={label}
    >
      <Label>{label}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {emptyLabel ? (
            <ListBox.Item id={EMPTY_KEY} textValue={emptyLabel}>
              {emptyLabel}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ) : null}
          {options.map((option) => (
            <ListBox.Item key={option.value} id={option.value} textValue={option.label}>
              {option.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}
