'use client';

import { SearchField } from '@heroui/react';

type CitizenAppealTextFilterProps = {
  id?: string;
  'aria-label': string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
};

export function CitizenAppealTextFilter({
  id,
  'aria-label': ariaLabel,
  placeholder,
  value,
  onChange,
}: CitizenAppealTextFilterProps) {
  return (
    <SearchField
      id={id}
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
