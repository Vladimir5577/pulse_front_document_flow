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
  description: string;
  dateFrom: string;
  dateTo: string;
  onTitleChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onDateFromChange: (value: string) => void;
  onDateToChange: (value: string) => void;
}

export function ArchiveFilters({
  title,
  description,
  dateFrom,
  dateTo,
  onTitleChange,
  onDescriptionChange,
  onDateFromChange,
  onDateToChange,
}: ArchiveFiltersProps) {
  return (
    <div className="grid w-full max-w-4xl grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div className="flex w-full flex-col gap-1">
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

      <div className="flex w-full flex-col gap-1">
        <Label>Описание</Label>
        <SearchField
          aria-label="Поиск по описанию"
          className="w-full"
          value={description}
          onChange={onDescriptionChange}
        >
          <SearchField.Group className="w-full">
            <SearchField.SearchIcon />
            <SearchField.Input className="w-full" placeholder="Поиск по описанию" />
            <SearchField.ClearButton />
          </SearchField.Group>
        </SearchField>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:col-span-2 lg:col-span-2">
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
    </div>
  );
}
