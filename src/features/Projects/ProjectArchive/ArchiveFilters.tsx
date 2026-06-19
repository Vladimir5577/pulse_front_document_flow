'use client';

import { Input, Label, SearchField, TextField } from '@heroui/react';

interface ArchiveDateFilterProps {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
}

function ArchiveDateFilter({ label, name, value, onChange }: ArchiveDateFilterProps) {
  return (
    <TextField className="w-full" name={name}>
      <Label>{label}</Label>
      <Input
        type="date"
        variant="secondary"
        className="w-full"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </TextField>
  );
}

interface ArchiveFiltersProps {
  title: string;
  dateFrom: string;
  dateTo: string;
  onTitleChange: (value: string) => void;
  onDateFromChange: (value: string) => void;
  onDateToChange: (value: string) => void;
}

export function ArchiveFilters({
  title,
  dateFrom,
  dateTo,
  onTitleChange,
  onDateFromChange,
  onDateToChange,
}: ArchiveFiltersProps) {
  return (
    <div className="grid max-w-xl grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
      <div className="flex w-full flex-col gap-1 col-span-2">
        <Label>Название</Label>
        <SearchField
          aria-label="Поиск по названию"
          className="w-full"
          value={title}
          onChange={onTitleChange}
        >
          <SearchField.Group className="w-full">
            <SearchField.SearchIcon />
            <SearchField.Input className="w-full" placeholder="Поиск по названию" />
            <SearchField.ClearButton />
          </SearchField.Group>
        </SearchField>
      </div>

      <ArchiveDateFilter
        label="Архивировано с"
        name="archive-date-from"
        value={dateFrom}
        onChange={onDateFromChange}
      />

      <ArchiveDateFilter
        label="Архивировано по"
        name="archive-date-to"
        value={dateTo}
        onChange={onDateToChange}
      />
    </div>
  );
}
