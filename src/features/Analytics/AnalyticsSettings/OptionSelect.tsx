'use client';

import type { Key } from '@heroui/react';
import { Label, ListBox, Select } from '@heroui/react';

export interface SelectOptionItem {
  value: string;
  label: string;
}

interface OptionSelectProps {
  label?: string;
  ariaLabel?: string;
  placeholder?: string;
  value: string;
  options: readonly SelectOptionItem[];
  emptyOption?: SelectOptionItem;
  isRequired?: boolean;
  isDisabled?: boolean;
  className?: string;
  triggerClassName?: string;
  onChange: (value: string) => void;
}

export function OptionSelect({
  label,
  ariaLabel,
  placeholder,
  value,
  options,
  emptyOption,
  isRequired = false,
  isDisabled = false,
  className = 'w-full',
  triggerClassName,
  onChange,
}: OptionSelectProps) {
  const effectiveValue =
    value !== '' ? value : emptyOption ? emptyOption.value : null;

  return (
    <Select
      aria-label={ariaLabel ?? label}
      className={className}
      isDisabled={isDisabled}
      isRequired={isRequired}
      placeholder={placeholder}
      value={effectiveValue}
      onChange={(next: Key | null) => {
        const str = next !== null ? String(next) : '';
        if (emptyOption && str === emptyOption.value) {
          onChange('');
          return;
        }
        onChange(str);
      }}
    >
      {label ? <Label>{label}</Label> : null}
      <Select.Trigger className={triggerClassName}>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {emptyOption ? (
            <ListBox.Item id={emptyOption.value} textValue={emptyOption.label}>
              {emptyOption.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ) : null}
          {options.map((opt) => (
            <ListBox.Item key={opt.value} id={opt.value} textValue={opt.label}>
              {opt.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}
