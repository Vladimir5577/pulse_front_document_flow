'use client';

import type { Key } from '@heroui/react';
import { Label, ListBox, Select } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useCallback, useEffect, useMemo } from 'react';

import { buildMyTasksTableItems } from '@/features/MyTasks/utils/buildMyTasksTableItems';
import { MyTasksTable } from '@/features/MyTasks/MyTasksTable';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { myTasksStatusFilterChanged } from '@/redux/myTasks/myTasksSlice';
import { fetchMyTasks } from '@/redux/myTasks/myTasksThunk';
import type { MyTasksStatusFilter } from '@/types/features/myTasks';

const FILTER_OPTIONS: { value: MyTasksStatusFilter; label: string }[] = [
  { value: 'open', label: 'Активные' },
  { value: 'closed', label: 'Выполненные' },
];

export default function MyTasks() {
  const dispatch = useAppDispatch();
  const { assignedCards, assignedSubtasks, statusFilter, loading, error } = useAppSelector(
    (state) => state.myTasks,
  );

  useEffect(() => {
    void dispatch(fetchMyTasks());
  }, [dispatch]);

  const items = useMemo(
    () => buildMyTasksTableItems(assignedCards, assignedSubtasks),
    [assignedCards, assignedSubtasks],
  );

  const isClosed = statusFilter === 'closed';
  const totalItems = items.length;
  const filterLabel =
    FILTER_OPTIONS.find((option) => option.value === statusFilter)?.label ?? 'Активные';

  const handleFilterChange = useCallback(
    (value: Key | null) => {
      if (value === null) return;
      const next = String(value) as MyTasksStatusFilter;
      if (next === statusFilter) return;
      if (next !== 'open' && next !== 'closed') return;
      dispatch(myTasksStatusFilterChanged(next));
      void dispatch(fetchMyTasks({ statusFilter: next }));
    },
    [dispatch, statusFilter],
  );

  return (
    <div className="p-2 md:p-6">
      <Widget className="w-full">
        <Widget.Header className="flex h-auto flex-col gap-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <Widget.Description className="shrink-0">
            Всего задач: {totalItems}
          </Widget.Description>

          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center sm:justify-end">
            <Select
              className="w-full sm:min-w-[200px] sm:max-w-[240px]"
              value={statusFilter}
              onChange={handleFilterChange}
              aria-label="Фильтр задач"
            >
              <Label className="sr-only">Статус</Label>
              <Select.Trigger>
                <Select.Value>{filterLabel}</Select.Value>
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover className="rounded-xl">
                <ListBox>
                  {FILTER_OPTIONS.map((option) => (
                    <ListBox.Item key={option.value} id={option.value} textValue={option.label}>
                      {option.label}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
          </div>
        </Widget.Header>

        {error ? (
          <div className="text-danger px-4 pb-2 text-sm" role="alert">
            {error}
          </div>
        ) : null}

        <Widget.Content className="bg-transparent p-0 shadow-none [box-shadow:none]">
          <MyTasksTable items={items} loading={loading} isClosed={isClosed} />
        </Widget.Content>
      </Widget>
    </div>
  );
}
