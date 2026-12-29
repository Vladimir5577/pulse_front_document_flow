'use client';

import { ListCheck } from '@gravity-ui/icons';
import { Label, ListBox } from '@heroui/react';
import { useMemo } from 'react';

import { useAppSelector } from '@/redux/hooks';
import type { KanbanProjectNavItem } from '@/types/global';

export function SelectProject({
  disabled,
  onSelect,
}: {
  disabled?: boolean;
  onSelect: (project: KanbanProjectNavItem) => void;
}) {
  const projects = useAppSelector((state) => state.auth.user?.projects ?? []);
  const loading = useAppSelector((state) => state.auth.loading);
  const sorted = useMemo(
    () => [...projects].sort((a, b) => a.name.localeCompare(b.name, 'ru')),
    [projects],
  );

  if (loading) return <p role="status" className="text-muted text-sm">Загрузка проектов…</p>;

  if (sorted.length === 0) {
    return <p className="text-muted text-sm">Нет доступных проектов.</p>;
  }

  return (
    <ListBox
      aria-label="Выберите проект"
      className="max-h-72 w-full overflow-y-auto"
      selectionMode="none"
      onAction={(key) => {
        if (disabled) return;
        const project = sorted.find((item) => String(item.id) === String(key));
        if (project) onSelect(project);
      }}
    >
      {sorted.map((project) => (
        <ListBox.Item key={project.id} id={project.id} textValue={project.name}>
          <ListCheck className="text-muted size-4 shrink-0" />
          <Label>{project.name}</Label>
        </ListBox.Item>
      ))}
    </ListBox>
  );
}
