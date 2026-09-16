'use client';

import type { Key } from '@heroui/react';
import { Label, ListBox, ListBoxLoadMoreItem, Select, Spinner } from '@heroui/react';
import { useMemo, useState } from 'react';

import { DocumentsFlowTextFilter } from '@/features/DocumentsFlow/DocumentsFlowTextFilter';
import { collaborantName, useTaskCollaborants } from '@/features/Tasks/useTaskCollaborants';

export function TasksUserFilter({
  label,
  value,
  allValue,
  meId,
  selectedLabel,
  onChange,
}: {
  label: string;
  value: string;
  allValue: string;
  meId: string;
  selectedLabel: string | null;
  onChange: (value: string, name: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const { items, loading, searchDraft, setSearchDraft, canLoadMore, loadMore } = useTaskCollaborants(open);

  const choices = useMemo(() => {
    const seen = new Set([allValue, 'none', meId].filter(Boolean));
    const others: { value: string; label: string }[] = [];
    for (const user of items) {
      const id = String(user.id);
      if (seen.has(id)) continue;
      seen.add(id);
      others.push({ value: id, label: collaborantName(user) });
    }
    if (/^\d+$/.test(value) && !seen.has(value)) {
      others.push({ value, label: selectedLabel ?? `#${value}` });
    }
    return [
      { value: allValue, label: 'Все' },
      ...(meId ? [{ value: meId, label: 'Я' }] : []),
      { value: 'none', label: 'Не назначен' },
      ...others,
    ];
  }, [allValue, items, meId, selectedLabel, value]);

  return (
    <Select
      className="w-full"
      placeholder="Выберите элемент"
      value={value || null}
      onChange={(next: Key | null) => {
        const id = next ? String(next) : allValue;
        const picked = choices.find((choice) => choice.value === id);
        onChange(id, /^\d+$/.test(id) ? (picked?.label ?? null) : null);
      }}
      onOpenChange={setOpen}
      aria-label={label}
    >
      <Label>{label}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <div className="px-2 pt-2" onPointerDown={(event) => event.stopPropagation()}>
          <DocumentsFlowTextFilter
            aria-label={`Поиск: ${label}`}
            placeholder="Фамилия, имя или логин"
            value={searchDraft}
            onChange={setSearchDraft}
          />
        </div>
        <ListBox>
          {choices.map((choice) => (
            <ListBox.Item key={choice.value || 'all'} id={choice.value} textValue={choice.label}>
              {choice.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
          {canLoadMore || (loading && items.length === 0) ? (
            <ListBoxLoadMoreItem isLoading={loading} onLoadMore={loadMore}>
              <div className="flex items-center justify-center gap-2 py-2">
                <Spinner size="sm" />
                <span className="text-muted text-sm">Загрузка…</span>
              </div>
            </ListBoxLoadMoreItem>
          ) : null}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}
