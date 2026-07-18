'use client';

import type { Key } from '@heroui/react';
import { ListBox, Select } from '@heroui/react';

import type { DocumentTypeDto } from '@/types/features/documentsFlow';

const ALL_TYPES_KEY = 'all';

type DocumentsFlowTypeFilterProps = {
  'aria-label': string;
  types: DocumentTypeDto[];
  /** id типа строкой; '' — все типы. */
  value: string;
  onChange: (typeId: string) => void;
};

export function DocumentsFlowTypeFilter({
  'aria-label': ariaLabel,
  types,
  value,
  onChange,
}: DocumentsFlowTypeFilterProps) {
  const handleChange = (key: Key | null) => {
    onChange(key == null || String(key) === ALL_TYPES_KEY ? '' : String(key));
  };

  return (
    <Select
      aria-label={ariaLabel}
      className="w-full"
      placeholder="Тип документа"
      value={value === '' ? ALL_TYPES_KEY : value}
      onChange={handleChange}
    >
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          <ListBox.Item id={ALL_TYPES_KEY} textValue="Все типы">
            Все типы
            <ListBox.ItemIndicator />
          </ListBox.Item>
          {types.map((type) => (
            <ListBox.Item key={type.id} id={String(type.id)} textValue={type.name}>
              {type.name}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}
