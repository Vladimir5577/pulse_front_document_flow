'use client';

import { Funnel, FunnelXmark, Xmark } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Checkbox, Chip, Label, ListBox, Select } from '@heroui/react';
import { Segment } from '@heroui-pro/react';
import { useCallback, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { DocumentsFlowDateFilter } from '@/features/DocumentsFlow/DocumentsFlowDateFilter';
import { DocumentsFlowTextFilter } from '@/features/DocumentsFlow/DocumentsFlowTextFilter';
import { TasksUserFilter } from '@/features/Tasks/TasksUserFilter';
import { useAppSelector } from '@/redux/hooks';
import type { TasksFilters as TasksFiltersState, TasksKindFilter } from '@/types/features/tasks';

import { defaultTasksFilters } from './useTasksPageUrl';

const COMPLETED_TABS = [
  { value: 'false', label: 'Невыполненные' },
  { value: 'true', label: 'Выполненные' },
  { value: 'all', label: 'Все' },
] as const;

const PRIORITY_CHOICES = [
  { value: '', label: '— Все —' },
  { value: 'high', label: 'Высокий' },
  { value: 'medium', label: 'Средний' },
  { value: 'low', label: 'Низкий' },
  { value: 'none', label: 'Не назначен' },
];

const KIND_CHOICES = [
  { value: '', label: '— Все —' },
  { value: 'task', label: 'Задачи' },
  { value: 'subtask', label: 'Подзадачи' },
];

const ARCHIVED_CHOICES = [
  { value: 'false', label: 'Нет' },
  { value: 'true', label: 'Да' },
  { value: 'all', label: 'Все' },
];

function FilterSelect({
  label,
  value,
  choices,
  onChange,
}: {
  label: string;
  value: string;
  choices: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <Select
      className="w-full"
      placeholder="Выберите элемент"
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
          {choices.map((choice) => (
            <ListBox.Item key={choice.value || 'all'} id={choice.value} textValue={choice.label}>
              {choice.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

function formatFilterDay(value: string): string {
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return value;
  return new Date(year, month - 1, day).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}

function dateChipLabel(title: string, from: string, to: string): string {
  const parts = [title];
  if (from) parts.push(`с ${formatFilterDay(from)}`);
  if (to) parts.push(`до ${formatFilterDay(to)}`);
  return parts.join(' ');
}

function DatePair({
  label,
  from,
  to,
  onFrom,
  onTo,
}: {
  label: string;
  from: string;
  to: string;
  onFrom: (value: string) => void;
  onTo: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label>{label}</Label>
      <div className="grid grid-cols-2 gap-2">
        <DocumentsFlowDateFilter aria-label={`${label} от`} value={from} onChange={onFrom} />
        <DocumentsFlowDateFilter aria-label={`${label} до`} value={to} onChange={onTo} />
      </div>
    </div>
  );
}

export function TasksFilters({
  searchDraft,
  onSearchDraftChange,
  onPatch,
}: {
  searchDraft: string;
  onSearchDraftChange: (value: string) => void;
  onPatch: (patch: Partial<TasksFiltersState>) => void;
}) {
  const user = useAppSelector((state) => state.auth.user);
  const filters = useAppSelector((state) => state.tasks.filters);
  const projects = useMemo(() => user?.projects ?? [], [user?.projects]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [authorLabel, setAuthorLabel] = useState<string | null>(null);
  const [assigneeLabel, setAssigneeLabel] = useState<string | null>(null);

  const meId = user?.id ? String(user.id) : '';

  const projectChoices = useMemo(
    () => [{ value: '', label: '— Все —' }, ...projects.map((project) => ({ value: String(project.id), label: project.name }))],
    [projects],
  );

  const chips = useMemo(() => {
    const items: { key: keyof TasksFiltersState; label: string }[] = [];
    if (filters.projectId) {
      items.push({
        key: 'projectId',
        label: `Проект: ${projects.find((project) => String(project.id) === filters.projectId)?.name ?? filters.projectId}`,
      });
    }
    if (filters.priority) {
      items.push({
        key: 'priority',
        label: PRIORITY_CHOICES.find((choice) => choice.value === filters.priority)?.label ?? 'Приоритет',
      });
    }
    if (filters.authorId === 'none') items.push({ key: 'authorId', label: 'Автор: не назначен' });
    else if (filters.authorId) items.push({ key: 'authorId', label: authorLabel ?? 'Автор' });
    if (filters.assigneeId === 'all') items.push({ key: 'assigneeId', label: 'Все исполнители' });
    else if (filters.assigneeId === 'none') items.push({ key: 'assigneeId', label: 'Исполнитель: не назначен' });
    else if (filters.assigneeId && filters.assigneeId !== String(user?.id ?? '')) {
      items.push({ key: 'assigneeId', label: `Исполнитель: ${assigneeLabel ?? filters.assigneeId}` });
    }
    if (filters.kind) {
      items.push({
        key: 'kind',
        label: `Тип: ${KIND_CHOICES.find((choice) => choice.value === filters.kind)?.label ?? filters.kind}`,
      });
    }
    if (filters.archived !== 'false') {
      items.push({
        key: 'archived',
        label: `Архив: ${ARCHIVED_CHOICES.find((choice) => choice.value === filters.archived)?.label ?? filters.archived}`,
      });
    }
    if (filters.dueFrom || filters.dueTo) {
      items.push({ key: 'dueFrom', label: dateChipLabel('Срок', filters.dueFrom, filters.dueTo) });
    }
    if (filters.trackedFrom || filters.trackedTo) {
      items.push({ key: 'trackedFrom', label: dateChipLabel('Запись времени', filters.trackedFrom, filters.trackedTo) });
    }
    if (filters.createdFrom || filters.createdTo) {
      items.push({ key: 'createdFrom', label: dateChipLabel('Создана', filters.createdFrom, filters.createdTo) });
    }
    if (filters.completedFrom || filters.completedTo) {
      items.push({ key: 'completedFrom', label: dateChipLabel('Выполнена', filters.completedFrom, filters.completedTo) });
    }
    if (filters.archivedFrom || filters.archivedTo) {
      items.push({ key: 'archivedFrom', label: dateChipLabel('Архивирована', filters.archivedFrom, filters.archivedTo) });
    }
    return items;
  }, [assigneeLabel, authorLabel, filters, projects, user?.id]);

  const panelOpen = filtersOpen || chips.length > 0;

  const handleToggleFilters = useCallback(() => {
    if (!panelOpen) {
      setFiltersOpen(true);
      return;
    }
    setFiltersOpen(false);
    if (chips.length === 0) return;
    setAuthorLabel(null);
    setAssigneeLabel(null);
    onPatch(defaultTasksFilters(user?.id ?? null));
  }, [chips.length, onPatch, panelOpen, user?.id]);

  const clearChip = (key: keyof TasksFiltersState) => {
    if (key === 'authorId') setAuthorLabel(null);
    if (key === 'assigneeId') setAssigneeLabel(null);
    if (key === 'dueFrom') {
      onPatch({ dueFrom: '', dueTo: '' });
      return;
    }
    if (key === 'trackedFrom') {
      onPatch({ trackedFrom: '', trackedTo: '' });
      return;
    }
    if (key === 'createdFrom') {
      onPatch({ createdFrom: '', createdTo: '' });
      return;
    }
    if (key === 'completedFrom') {
      onPatch({ completedFrom: '', completedTo: '' });
      return;
    }
    if (key === 'archivedFrom') {
      onPatch({ archivedFrom: '', archivedTo: '' });
      return;
    }
    if (key === 'assigneeId') {
      onPatch({ assigneeId: user?.id ? String(user.id) : '' });
      return;
    }
    if (key === 'archived') {
      onPatch({ archived: 'false' });
      return;
    }
    onPatch({ [key]: '' });
  };

  return (
    <>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <div className="w-full min-w-0 sm:w-72">
          <DocumentsFlowTextFilter
            aria-label="Поиск по задачам"
            placeholder="Название задачи"
            value={searchDraft}
            onChange={onSearchDraftChange}
          />
        </div>
        <Checkbox
          isSelected={Boolean(meId) && filters.assigneeId === meId}
          onChange={(checked) => {
            setAssigneeLabel(null);
            onPatch({ assigneeId: checked && meId ? meId : 'all' });
          }}
          variant="secondary"
          className="flex shrink-0 items-center gap-2 text-sm text-foreground/90"
        >
          <Checkbox.Content className="flex select-none items-center text-xs sm:text-sm">
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            Мои задачи
          </Checkbox.Content>
        </Checkbox>
        <div className="relative shrink-0">
          <ButtonIcon
            label={panelOpen ? 'Сбросить фильтры' : 'Фильтры'}
            size="md"
            variant={panelOpen ? 'secondary' : 'ghost'}
            onPress={handleToggleFilters}
          >
            {panelOpen ? (
              <FunnelXmark className="text-accent size-4" />
            ) : (
              <Funnel className="text-accent size-4" />
            )}
          </ButtonIcon>
          {chips.length > 0 ? (
            <span className="bg-accent text-accent-foreground pointer-events-none absolute -top-0.5 -end-0.5 flex size-4 items-center justify-center rounded-full text-[10px] font-semibold">
              {chips.length}
            </span>
          ) : null}
        </div>
      </div>

      {panelOpen ? (
        <div className="flex shrink-0 flex-col gap-3">
          <div className="border-border bg-default/30 grid grid-cols-1 gap-3 rounded-xl border p-3 sm:grid-cols-2 xl:grid-cols-3">
            <FilterSelect
              label="Проект"
              value={filters.projectId}
              choices={projectChoices}
              onChange={(projectId) => onPatch({ projectId })}
            />
            <FilterSelect
              label="Приоритет"
              value={filters.priority}
              choices={PRIORITY_CHOICES}
              onChange={(priority) => onPatch({ priority })}
            />
            <FilterSelect
              label="Тип"
              value={filters.kind}
              choices={KIND_CHOICES}
              onChange={(kind) => onPatch({ kind: kind as TasksKindFilter })}
            />
            <TasksUserFilter
              label="Автор"
              value={filters.authorId}
              allValue=""
              meId={meId}
              selectedLabel={authorLabel}
              onChange={(authorId, name) => {
                setAuthorLabel(name);
                onPatch({ authorId });
              }}
            />
            <TasksUserFilter
              label="Исполнитель"
              value={filters.assigneeId}
              allValue="all"
              meId={meId}
              selectedLabel={assigneeLabel}
              onChange={(assigneeId, name) => {
                setAssigneeLabel(name);
                onPatch({ assigneeId });
              }}
            />
            <FilterSelect
              label="Архив"
              value={filters.archived}
              choices={ARCHIVED_CHOICES}
              onChange={(archived) => onPatch({ archived: archived as TasksFiltersState['archived'] })}
            />
            <DatePair
              label="Срок"
              from={filters.dueFrom}
              to={filters.dueTo}
              onFrom={(dueFrom) => onPatch({ dueFrom })}
              onTo={(dueTo) => onPatch({ dueTo })}
            />
            <DatePair
              label="Запись времени сотрудниками"
              from={filters.trackedFrom}
              to={filters.trackedTo}
              onFrom={(trackedFrom) => onPatch({ trackedFrom })}
              onTo={(trackedTo) => onPatch({ trackedTo })}
            />
            <DatePair
              label="Создана"
              from={filters.createdFrom}
              to={filters.createdTo}
              onFrom={(createdFrom) => onPatch({ createdFrom })}
              onTo={(createdTo) => onPatch({ createdTo })}
            />
            <DatePair
              label="Выполнена"
              from={filters.completedFrom}
              to={filters.completedTo}
              onFrom={(completedFrom) => onPatch({ completedFrom })}
              onTo={(completedTo) => onPatch({ completedTo })}
            />
            <DatePair
              label="Архивирована"
              from={filters.archivedFrom}
              to={filters.archivedTo}
              onFrom={(archivedFrom) => onPatch({ archivedFrom })}
              onTo={(archivedTo) => onPatch({ archivedTo })}
            />
          </div>

          {chips.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              {chips.map((chip) => (
                <Chip key={chip.key} color="accent" size="sm" variant="soft" className="max-w-full pe-1">
                  <Chip.Label className="truncate">{chip.label}</Chip.Label>
                  <ButtonIcon
                    label={`Убрать фильтр: ${chip.label}`}
                    className="text-inherit max-h-4 max-w-4 min-h-4 min-w-4 shrink-0 hover:bg-transparent"
                    size="sm"
                    variant="ghost"
                    onPress={() => clearChip(chip.key)}
                  >
                    <Xmark className="size-3" />
                  </ButtonIcon>
                </Chip>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      <Segment
        aria-label="Фильтр по выполненности"
        className="w-full shrink-0"
        selectedKey={filters.completed}
        size="sm"
        onSelectionChange={(key) => {
          const next = String(key) as TasksFiltersState['completed'];
          if (next !== filters.completed) onPatch({ completed: next });
        }}
      >
        {COMPLETED_TABS.map((tab) => (
          <Segment.Item key={tab.value} className="min-w-fit flex-1" id={tab.value}>
            {tab.label}
          </Segment.Item>
        ))}
      </Segment>
    </>
  );
}
