'use client';

import { Label, ListBox, Select, type Key } from '@heroui/react';
import { useCallback } from 'react';

import { DEFAULT_PAGE } from '@/config';
import { useProjectsListUrl } from '@/features/Projects/ProjectsList/useProjectsListUrl';
import { useAppSelector } from '@/redux/hooks';
import type { ProjectsListStatus } from '@/types/features/projectsList';

const STATUS_OPTIONS: readonly { value: ProjectsListStatus; label: string }[] = [
  { value: 'active', label: 'Активные' },
  { value: 'deleted', label: 'Удалённые' },
  { value: 'all', label: 'Все' },
];

type ProjectsListStatusSelectProps = {
  className?: string;
};

export function ProjectsListStatusSelect({ className }: ProjectsListStatusSelectProps) {
  const { applyQuery } = useProjectsListUrl();
  const status = useAppSelector((state) => state.projects.list.status);

  const handleChange = useCallback(
    (next: Key | null) => {
      if (next == null) {
        return;
      }

      applyQuery({ status: String(next) as ProjectsListStatus, page: DEFAULT_PAGE });
    },
    [applyQuery],
  );

  return (
    <Select
      className={className}
      aria-label="Статус проектов"
      value={status}
      onChange={handleChange}
    >
      <Label className="sr-only">Статус</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {STATUS_OPTIONS.map((option) => (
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
