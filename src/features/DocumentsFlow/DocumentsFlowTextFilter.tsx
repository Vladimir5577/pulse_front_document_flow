'use client';

import { SearchField } from '@heroui/react';

type DocumentsFlowTextFilterProps = {
  'aria-label': string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
};

export function DocumentsFlowTextFilter({
  'aria-label': ariaLabel,
  placeholder,
  value,
  onChange,
}: DocumentsFlowTextFilterProps) {
  return (
    <SearchField
      aria-label={ariaLabel}
      variant="primary"
      className="w-full"
      value={value}
      onChange={onChange}
    >
      <SearchField.Group className="w-full">
        <SearchField.SearchIcon />
        <SearchField.Input className="w-full" placeholder={placeholder} />
        <SearchField.ClearButton />
      </SearchField.Group>
    </SearchField>
  );
}
