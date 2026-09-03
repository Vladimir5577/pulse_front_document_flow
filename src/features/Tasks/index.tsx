'use client';

import type { Key } from '@heroui/react';
import { Label, ListBox, Select } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { AppAside } from '@/features/AppSidebar/AppAside';
import { buildTasksTableItems } from '@/features/Tasks/utils/buildTasksTableItems';
import { TasksTable } from '@/features/Tasks/TasksTable';
import { RightsDeniedModal } from '@/features/Projects/modals/RightsDeniedModal';
import { TaskView } from '@/features/TaskView';
import { cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { TASK_VIEW_CHANGED, type TaskViewChangedDetail } from '@/redux/taskView/events';
import { setRightsDeniedModalOpen, setTaskViewActiveTab } from '@/redux/taskView/slices';
import { tasksCardPatched, tasksItemRemoved, tasksStatusFilterChanged } from '@/redux/tasks/tasksSlice';
import { closeTask, fetchTasks, openTask } from '@/redux/tasks/tasksThunk';
import type { TasksStatusFilter, TasksTableItem } from '@/types/features/tasks';
import type { TaskViewActiveTab } from '@/types/features/taskView';

const FILTER_OPTIONS: { value: TasksStatusFilter; label: string }[] = [
  { value: 'open', label: 'Активные' },
  { value: 'closed', label: 'Выполненные' },
];

const TASK_SEARCH_PARAM = 'task';
const TAB_SEARCH_PARAM = 'tab';
const LG_MEDIA = '(min-width: 1024px)';
const EDIT_DIALOG_TABS = ['comments', 'description', 'subtasks', 'info'] as const satisfies readonly TaskViewActiveTab[];

function parseTaskId(value: string | null): number | null {
  if (!value) return null;
  const id = Number.parseInt(value, 10);
  if (!Number.isFinite(id) || id <= 0) return null;
  return id;
}

function isTaskViewTab(value: unknown): value is TaskViewActiveTab {
  return typeof value === 'string' && (EDIT_DIALOG_TABS as readonly string[]).includes(value);
}

export default function Tasks() {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { assignedCards, assignedSubtasks, statusFilter, loading, error } = useAppSelector(
    (state) => state.tasks,
  );
  const isRightsModalOpen = useAppSelector((state) => state.taskView.rightsDeniedModalOpen);

  const [isLg, setIsLg] = useState(false);
  const [isReady, setReady] = useState(false);

  const selectedCardId = parseTaskId(searchParams.get(TASK_SEARCH_PARAM));
  const tabParam = searchParams.get(TAB_SEARCH_PARAM);

  useEffect(() => {
    const lgQuery = window.matchMedia(LG_MEDIA);
    const sync = () => setIsLg(lgQuery.matches);
    sync();
    setReady(true);
    lgQuery.addEventListener('change', sync);
    return () => lgQuery.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    void dispatch(fetchTasks());
  }, [dispatch]);

  const items = useMemo(
    () => buildTasksTableItems(assignedCards, assignedSubtasks),
    [assignedCards, assignedSubtasks],
  );

  const syncUrl = useCallback(
    (cardId: number | null, tab?: TaskViewActiveTab) => {
      const params = new URLSearchParams(searchParams.toString());
      if (cardId) {
        params.set(TASK_SEARCH_PARAM, String(cardId));
        if (tab) {
          params.set(TAB_SEARCH_PARAM, tab);
        } else {
          params.delete(TAB_SEARCH_PARAM);
        }
      } else {
        params.delete(TASK_SEARCH_PARAM);
        params.delete(TAB_SEARCH_PARAM);
      }
      const query = params.toString();
      window.history.pushState(null, '', query ? `${pathname}?${query}` : pathname);
    },
    [pathname, searchParams],
  );

  const handleSelectItem = useCallback(
    (item: TasksTableItem) => {
      syncUrl(item.cardId, item.kind === 'subtask' ? 'subtasks' : undefined);
    },
    [syncUrl],
  );
  const handleCloseDetail = useCallback(() => syncUrl(null), [syncUrl]);

  useEffect(() => {
    if (selectedCardId == null) {
      dispatch(closeTask());
      return;
    }
    void dispatch(openTask(selectedCardId));
  }, [dispatch, selectedCardId]);

  useEffect(() => {
    if (selectedCardId == null) return;
    dispatch(setTaskViewActiveTab(isTaskViewTab(tabParam) ? tabParam : 'comments'));
  }, [dispatch, selectedCardId, tabParam]);

  useEffect(() => {
    const onChanged = (event: Event) => {
      const detail = (event as CustomEvent<TaskViewChangedDetail>).detail;
      if (detail.kind === 'cardRemoved') {
        dispatch(tasksItemRemoved({ kind: 'card', id: detail.cardId }));
        return;
      }
      if (detail.kind !== 'card') return;
      const { id, title, priority, dueDate, columnId, columnTitle, completedAt } = detail.card;
      dispatch(
        tasksCardPatched({
          cardId: id,
          title,
          priority,
          dueDate,
          columnId,
          columnTitle,
          completedAt,
        }),
      );
    };
    window.addEventListener(TASK_VIEW_CHANGED, onChanged);
    return () => window.removeEventListener(TASK_VIEW_CHANGED, onChanged);
  }, [dispatch]);

  useEffect(
    () => () => {
      dispatch(closeTask());
    },
    [dispatch],
  );

  const isClosed = statusFilter === 'closed';
  const totalItems = items.length;
  const filterLabel =
    FILTER_OPTIONS.find((option) => option.value === statusFilter)?.label ?? 'Активные';

  const handleFilterChange = useCallback(
    (value: Key | null) => {
      if (value === null) return;
      const next = String(value) as TasksStatusFilter;
      if (next === statusFilter) return;
      if (next !== 'open' && next !== 'closed') return;
      dispatch(tasksStatusFilterChanged(next));
      void dispatch(fetchTasks({ statusFilter: next }));
    },
    [dispatch, statusFilter],
  );

  const list = (
    <div className={cn('p-2 md:p-6', selectedCardId != null && 'pr-0 md:pr-0')}>
      <Widget className={cn('w-full', selectedCardId != null && 'rounded-e-none')}>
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
          <TasksTable
            items={items}
            loading={loading}
            isClosed={isClosed}
            selectedCardId={selectedCardId}
            onSelectItem={handleSelectItem}
          />
        </Widget.Content>
      </Widget>
    </div>
  );

  const rightsModal = (
    <RightsDeniedModal
      isOpen={isRightsModalOpen}
      onOpenChange={(open) => dispatch(setRightsDeniedModalOpen(open))}
    />
  );

  if (!isReady) {
    return null;
  }

  if (!isLg && selectedCardId) {
    return (
      <div className="bg-background flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden">
        <TaskView onClose={handleCloseDetail} />
        {rightsModal}
      </div>
    );
  }

  return (
    <>
      {list}
      {isLg && selectedCardId ? (
        <AppAside>
          <div className="flex h-full min-h-0 flex-col overflow-hidden bg-background">
            <TaskView onClose={handleCloseDetail} />
          </div>
        </AppAside>
      ) : null}
      {rightsModal}
    </>
  );
}
