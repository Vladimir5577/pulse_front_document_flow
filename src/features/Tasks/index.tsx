'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Widget } from '@heroui-pro/react';

import { Pagination } from '@/components/Pagination';
import { AppAside, APP_ASIDE_TASKS_DEFAULT_SIZE, APP_ASIDE_TASKS_WIDTH_KEY } from '@/features/AppSidebar/AppAside';
import { TasksFilters } from '@/features/Tasks/TasksFilters';
import { TasksTable } from '@/features/Tasks/TasksTable';
import { useTasksPageUrl } from '@/features/Tasks/useTasksPageUrl';
import { TaskView } from '@/features/TaskView';
import {
  DOCUMENTS_FILTER_DEBOUNCE_MS,
  shouldApplyTextFilter,
} from '@/features/DocumentsFlow/documentsFlowFilters';
import { cn, formatDuration } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { TASK_VIEW_CHANGED, type TaskViewChangedDetail } from '@/redux/taskView/events';
import { setTaskViewActiveTab } from '@/redux/taskView/slices';
import { tasksCardPatched, tasksItemRemoved } from '@/redux/tasks/tasksSlice';
import { closeTask, fetchTasks, openTask } from '@/redux/tasks/tasksThunk';
import type { TaskListItem, TasksFilters as TasksFiltersState } from '@/types/features/tasks';
import { TASKS_PAGE_SIZE } from '@/types/features/tasks';
import type { TaskViewActiveTab } from '@/types/features/taskView';

const LG_MEDIA = '(min-width: 1024px)';

function tasksCountLabel(count: number): string {
  const n = Math.abs(count) % 100;
  const n1 = n % 10;
  if (n > 10 && n < 20) return `${count} задач`;
  if (n1 === 1) return `${count} задача`;
  if (n1 >= 2 && n1 <= 4) return `${count} задачи`;
  return `${count} задач`;
}
const EDIT_DIALOG_TABS = ['comments', 'description', 'subtasks', 'info'] as const satisfies readonly TaskViewActiveTab[];

function isTaskViewTab(value: unknown): value is TaskViewActiveTab {
  return typeof value === 'string' && (EDIT_DIALOG_TABS as readonly string[]).includes(value);
}

export default function Tasks() {
  const dispatch = useAppDispatch();
  const userId = useAppSelector((state) => state.auth.user?.id ?? null);
  const { items, total, loading, error, trackedMinutes } = useAppSelector((state) => state.tasks);
  const {
    pageFromUrl,
    filtersFromUrl,
    sortFromUrl,
    selectedCardId,
    tabFromUrl,
    setPageInUrl,
    setListUrl,
    setTaskInUrl,
  } = useTasksPageUrl(userId);

  const [isLg, setIsLg] = useState(false);
  const [isReady, setReady] = useState(false);
  const [searchDraft, setSearchDraft] = useState(filtersFromUrl.search);
  const isInitialMount = useRef(true);

  const filtersKey = JSON.stringify(filtersFromUrl);
  const sortColumn = sortFromUrl.column;
  const sortOrder = sortFromUrl.order;

  useEffect(() => {
    const lgQuery = window.matchMedia(LG_MEDIA);
    const sync = () => setIsLg(lgQuery.matches);
    sync();
    setReady(true);
    lgQuery.addEventListener('change', sync);
    return () => lgQuery.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    setSearchDraft(filtersFromUrl.search);
  }, [filtersFromUrl.search]);

  useEffect(() => {
    if (userId == null) return;
    const filters = JSON.parse(filtersKey) as TasksFiltersState;
    void dispatch(fetchTasks({ page: pageFromUrl, filters, sort: { column: sortColumn, order: sortOrder } }));
  }, [dispatch, filtersKey, pageFromUrl, sortColumn, sortOrder, userId]);

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    if (!shouldApplyTextFilter(searchDraft)) return;
    if (searchDraft === filtersFromUrl.search) return;
    const timeoutId = window.setTimeout(() => {
      setListUrl({ ...filtersFromUrl, search: searchDraft }, 1);
    }, DOCUMENTS_FILTER_DEBOUNCE_MS);
    return () => window.clearTimeout(timeoutId);
  }, [filtersFromUrl, searchDraft, setListUrl]);

  const handlePatch = useCallback(
    (patch: Partial<TasksFiltersState>) => {
      setListUrl({ ...filtersFromUrl, ...patch }, 1);
    },
    [filtersFromUrl, setListUrl],
  );

  const handleSelectItem = useCallback(
    (item: TaskListItem) => {
      setTaskInUrl(item.parentId ?? item.id, item.parentId != null ? 'subtasks' : undefined);
    },
    [setTaskInUrl],
  );
  const handleCloseDetail = useCallback(() => setTaskInUrl(null), [setTaskInUrl]);

  useEffect(() => {
    if (selectedCardId == null) {
      dispatch(closeTask());
      return;
    }
    void dispatch(openTask(selectedCardId));
  }, [dispatch, selectedCardId]);

  useEffect(() => {
    if (selectedCardId == null) return;
    dispatch(setTaskViewActiveTab(isTaskViewTab(tabFromUrl) ? tabFromUrl : 'comments'));
  }, [dispatch, selectedCardId, tabFromUrl]);

  useEffect(() => {
    const onChanged = (event: Event) => {
      const detail = (event as CustomEvent<TaskViewChangedDetail>).detail;
      if (detail.kind === 'cardRemoved') {
        dispatch(tasksItemRemoved(detail.cardId));
        return;
      }
      if (detail.kind !== 'card') return;
      const { id, title, priority, dueDate, columnId, columnTitle, completedAt, estimateMinutes, loggedMinutes } =
        detail.card;
      dispatch(
        tasksCardPatched({
          cardId: id,
          title,
          priority,
          dueDate,
          columnId,
          columnTitle,
          completedAt,
          estimateMinutes,
          loggedMinutes,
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

  const totalPages = Math.max(1, Math.ceil(total / TASKS_PAGE_SIZE));
  const trackedSummary =
    (filtersFromUrl.trackedFrom || filtersFromUrl.trackedTo) && trackedMinutes != null
      ? `Потрачено времени: ${formatDuration(trackedMinutes)}`
      : undefined;

  const list = (
    <div className={cn('flex w-full min-w-0 flex-col px-2 pt-3 pb-0 md:pl-6', selectedCardId != null ? 'md:pr-0' : 'md:pr-6')}>
      <Widget className={cn('flex w-full min-w-0 flex-col gap-4 p-4', selectedCardId != null && 'rounded-e-none')}>
        <TasksFilters
          searchDraft={searchDraft}
          onSearchDraftChange={setSearchDraft}
          onPatch={handlePatch}
        />

        {error ? (
          <p className="text-danger shrink-0 text-sm" role="alert">
            {error}
          </p>
        ) : null}

        <TasksTable
          items={items}
          loading={loading || userId == null}
          selectedCardId={selectedCardId}
          onSelectItem={handleSelectItem}
        />

        {totalPages > 1 ? (
          <Pagination
            currentPage={pageFromUrl}
            totalPages={totalPages}
            totalItems={total}
            itemsPerPage={TASKS_PAGE_SIZE}
            isLoading={loading}
            summaryExtra={trackedSummary}
            onPageChange={setPageInUrl}
          />
        ) : trackedSummary ? (
          <p className="text-muted text-sm">
            {tasksCountLabel(total)}, {trackedSummary}
          </p>
        ) : null}
      </Widget>
    </div>
  );

  if (!isReady) return null;

  if (!isLg && selectedCardId) {
    return (
      <div className="bg-background flex h-dvh min-h-0 flex-col overflow-hidden" data-fullscreen-detail="">
        <TaskView onClose={handleCloseDetail} />
      </div>
    );
  }

  return (
    <>
      {list}
      {isLg && selectedCardId ? (
        <AppAside widthKey={APP_ASIDE_TASKS_WIDTH_KEY} defaultSize={APP_ASIDE_TASKS_DEFAULT_SIZE}>
          <div className="flex h-full min-h-0 flex-col overflow-hidden bg-background">
            <TaskView onClose={handleCloseDetail} />
          </div>
        </AppAside>
      ) : null}
    </>
  );
}
