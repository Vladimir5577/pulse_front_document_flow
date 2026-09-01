'use client';

import type { Key } from '@heroui/react';
import { Label, ListBox, Select } from '@heroui/react';

const FILTER_CLEAR_OPTION = { value: '', label: '— Все —' };

type CitizenAppealFilterSelectProps = {
  label: string;
  value: string;
  choices: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
};

export function CitizenAppealFilterSelect({
  label,
  value,
  choices,
  onChange,
}: CitizenAppealFilterSelectProps) {
  return (
    <Select
      className="w-full"
      placeholder="Выберите"
      value={value || null}
      onChange={(next: Key | null) => onChange(next ? String(next) : '')}
      aria-label={label}
    >
      <Label>{label}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          <ListBox.Item
            id={FILTER_CLEAR_OPTION.value}
            textValue={FILTER_CLEAR_OPTION.label}
          >
            {FILTER_CLEAR_OPTION.label}
            <ListBox.ItemIndicator />
          </ListBox.Item>
          {choices.map((choice) => (
            <ListBox.Item
              key={choice.value}
              id={choice.value}
              textValue={choice.label}
            >
              {choice.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}
