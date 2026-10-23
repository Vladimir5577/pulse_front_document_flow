'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useMemo } from 'react';

import type { TasksFilters, TasksSort, TasksSortColumn } from '@/types/features/tasks';
import { EMPTY_TASKS_FILTERS } from '@/redux/tasks/tasksSlice';

const TASK_SEARCH_PARAM = 'task';
const TAB_SEARCH_PARAM = 'tab';

const SORT_COLUMNS = new Set<TasksSortColumn>(['title', 'createdAt', 'completedAt', 'priority']);
const DEFAULT_SORT: TasksSort = { column: 'priority', order: 'desc' };

function parsePage(value: string | null): number {
  if (!value) return 1;
  const page = Number.parseInt(value, 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
}

function parseId(value: string | null): string {
  if (!value || !/^\d+$/.test(value)) return '';
  return value;
}

function parseTri(value: string | null, fallback: TasksFilters['completed']): TasksFilters['completed'] {
  if (value === 'all') return 'all';
  if (value === 'true' || value === '1') return 'true';
  if (value === 'false' || value === '0') return 'false';
  return fallback;
}

export function parseTasksFiltersFromUrl(params: URLSearchParams, currentUserId: number | null): TasksFilters {
  const assigneeRaw = params.get('assignee_id');
  let assigneeId = '';
  if (assigneeRaw === 'all') assigneeId = 'all';
  else if (assigneeRaw === 'none') assigneeId = 'none';
  else if (assigneeRaw && /^\d+$/.test(assigneeRaw)) assigneeId = assigneeRaw;
  else if (currentUserId) assigneeId = String(currentUserId);

  const kind = params.get('kind');
  return {
    search: params.get('search') ?? '',
    projectId: parseId(params.get('project_id')),
    priority: ['high', 'medium', 'low', 'none'].includes(params.get('priority') ?? '')
      ? (params.get('priority') as string)
      : '',
    authorId: params.get('author_id') === 'none' ? 'none' : parseId(params.get('author_id')),
    assigneeId,
    completed: parseTri(params.get('completed'), 'false'),
    archived: parseTri(params.get('archived'), 'false'),
    kind: kind === 'task' || kind === 'subtask' ? kind : '',
    dueFrom: params.get('due_from') ?? '',
    dueTo: params.get('due_to') ?? '',
    trackedFrom: params.get('tracked_from') ?? '',
    trackedTo: params.get('tracked_to') ?? '',
    createdFrom: params.get('created_from') ?? '',
    createdTo: params.get('created_to') ?? '',
    completedFrom: params.get('completed_from') ?? '',
    completedTo: params.get('completed_to') ?? '',
    archivedFrom: params.get('archived_from') ?? '',
    archivedTo: params.get('archived_to') ?? '',
  };
}

function parseSortFromUrl(params: URLSearchParams): TasksSort {
  const raw = params.get('sort') ?? '';
  const column = SORT_COLUMNS.has(raw as TasksSortColumn) ? (raw as TasksSortColumn) : DEFAULT_SORT.column;
  const orderRaw = params.get('order');
  const order = orderRaw === 'asc' || orderRaw === 'desc' ? orderRaw : DEFAULT_SORT.order;
  return { column, order };
}

function buildListSearchParams(
  filters: TasksFilters,
  page: number,
  sort: TasksSort,
  currentUserId: number | null,
  taskId: string | null,
  tab: string | null,
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.search.trim()) params.set('search', filters.search.trim());
  if (filters.projectId) params.set('project_id', filters.projectId);
  if (filters.priority) params.set('priority', filters.priority);
  if (filters.authorId) params.set('author_id', filters.authorId);
  if (filters.assigneeId === 'all' || filters.assigneeId === 'none') {
    params.set('assignee_id', filters.assigneeId);
  } else if (filters.assigneeId && filters.assigneeId !== String(currentUserId ?? '')) {
    params.set('assignee_id', filters.assigneeId);
  }
  if (filters.completed !== 'false') params.set('completed', filters.completed);
  if (filters.archived !== 'false') params.set('archived', filters.archived);
  if (filters.kind) params.set('kind', filters.kind);
  if (filters.dueFrom) params.set('due_from', filters.dueFrom);
  if (filters.dueTo) params.set('due_to', filters.dueTo);
  if (filters.trackedFrom) params.set('tracked_from', filters.trackedFrom);
  if (filters.trackedTo) params.set('tracked_to', filters.trackedTo);
  if (filters.createdFrom) params.set('created_from', filters.createdFrom);
  if (filters.createdTo) params.set('created_to', filters.createdTo);
  if (filters.completedFrom) params.set('completed_from', filters.completedFrom);
  if (filters.completedTo) params.set('completed_to', filters.completedTo);
  if (filters.archivedFrom) params.set('archived_from', filters.archivedFrom);
  if (filters.archivedTo) params.set('archived_to', filters.archivedTo);
  if (sort.column !== DEFAULT_SORT.column) params.set('sort', sort.column);
  if (sort.order !== DEFAULT_SORT.order) params.set('order', sort.order);
  if (page > 1) params.set('page', String(page));
  if (taskId) params.set(TASK_SEARCH_PARAM, taskId);
  if (tab) params.set(TAB_SEARCH_PARAM, tab);
  return params;
}

export function defaultTasksFilters(currentUserId: number | null): TasksFilters {
  return {
    ...EMPTY_TASKS_FILTERS,
    assigneeId: currentUserId ? String(currentUserId) : '',
  };
}

export function useTasksPageUrl(currentUserId: number | null) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const pageFromUrl = useMemo(() => parsePage(searchParams.get('page')), [searchParams]);
  const filtersFromUrl = useMemo(
    () => parseTasksFiltersFromUrl(searchParams, currentUserId),
    [searchParams, currentUserId],
  );
  const sortFromUrl = useMemo(() => parseSortFromUrl(searchParams), [searchParams]);
  const selectedCardId = useMemo(() => {
    const raw = searchParams.get(TASK_SEARCH_PARAM);
    const id = raw ? Number.parseInt(raw, 10) : NaN;
    return Number.isFinite(id) && id > 0 ? id : null;
  }, [searchParams]);
  const tabFromUrl = searchParams.get(TAB_SEARCH_PARAM);

  const writeUrl = useCallback(
    (params: URLSearchParams) => {
      const query = params.toString();
      if (query === searchParams.toString()) return;
      window.history.pushState(null, '', query ? `${pathname}?${query}` : pathname);
    },
    [pathname, searchParams],
  );

  const setPageInUrl = useCallback(
    (page: number) => {
      const params = new URLSearchParams(searchParams.toString());
      if (page > 1) params.set('page', String(page));
      else params.delete('page');
      writeUrl(params);
    },
    [searchParams, writeUrl],
  );

  const setSortInUrl = useCallback(
    (sort: TasksSort) => {
      const params = new URLSearchParams(searchParams.toString());
      params.delete('sort');
      params.delete('order');
      params.delete('page');
      if (sort.column !== DEFAULT_SORT.column) params.set('sort', sort.column);
      if (sort.order !== DEFAULT_SORT.order) params.set('order', sort.order);
      writeUrl(params);
    },
    [searchParams, writeUrl],
  );

  const setListUrl = useCallback(
    (filters: TasksFilters, page: number) => {
      writeUrl(
        buildListSearchParams(
          filters,
          page,
          parseSortFromUrl(searchParams),
          currentUserId,
          searchParams.get(TASK_SEARCH_PARAM),
          searchParams.get(TAB_SEARCH_PARAM),
        ),
      );
    },
    [currentUserId, searchParams, writeUrl],
  );

  const setTaskInUrl = useCallback(
    (cardId: number | null, tab?: string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (cardId) {
        params.set(TASK_SEARCH_PARAM, String(cardId));
        if (tab) params.set(TAB_SEARCH_PARAM, tab);
        else params.delete(TAB_SEARCH_PARAM);
      } else {
        params.delete(TASK_SEARCH_PARAM);
        params.delete(TAB_SEARCH_PARAM);
      }
      writeUrl(params);
    },
    [searchParams, writeUrl],
  );

  return {
    pageFromUrl,
    filtersFromUrl,
    sortFromUrl,
    selectedCardId,
    tabFromUrl,
    setPageInUrl,
    setSortInUrl,
    setListUrl,
    setTaskInUrl,
  };
}
