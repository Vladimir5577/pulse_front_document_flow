import { apiFetch } from '@/lib/api';
import type { TaskListResponse, TasksFilters, TasksSort } from '@/types/features/tasks';
import { TASKS_PAGE_SIZE } from '@/types/features/tasks';
import type { AppDispatch, RootState } from '../store';
import {
  tasksListFetch,
  tasksListFetched,
  tasksListFetchError,
  tasksQueryChanged,
} from './tasksSlice';

export { closeTask, openTask } from '@/redux/taskView/thunks/cards';

function buildTasksQuery(page: number, filters: TasksFilters, sort: TasksSort): string {
  const params = new URLSearchParams();
  if (filters.search.trim()) params.set('search', filters.search.trim());
  if (filters.projectId) params.set('project_id', filters.projectId);
  if (filters.priority) params.set('priority', filters.priority);
  if (filters.authorId) params.set('author_id', filters.authorId);
  if (filters.assigneeId && filters.assigneeId !== 'all') {
    params.set('assignee_id', filters.assigneeId);
  }
  if (filters.completed !== 'all') params.set('completed', filters.completed);
  if (filters.archived !== 'all') params.set('archived', filters.archived);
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
  if (sort.column !== 'priority') params.set('sort', sort.column);
  if (sort.order !== 'desc') params.set('order', sort.order);
  if (page > 1) params.set('page', String(page));
  params.set('page_size', String(TASKS_PAGE_SIZE));
  return params.toString();
}

export const fetchTasks = (params?: { page: number; filters: TasksFilters; sort: TasksSort }) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const state = getState();
    const page = params?.page ?? state.tasks.page;
    const filters = params?.filters ?? state.tasks.filters;
    const sort = params?.sort ?? state.tasks.sort;
    if (params) dispatch(tasksQueryChanged({ page, filters, sort }));

    try {
      dispatch(tasksListFetch());
      const data = await apiFetch<TaskListResponse>(`/spa/api/kanban/tasks?${buildTasksQuery(page, filters, sort)}`, {
        method: 'GET',
        credentials: 'include',
        headers: { Authorization: `Bearer ${state.auth.accessToken}` },
      });
      dispatch(tasksListFetched({
        items: data.items ?? [],
        total: data.total ?? 0,
        trackedMinutes: data.trackedMinutes ?? null,
      }));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Не удалось загрузить задачи';
      dispatch(tasksListFetchError(message));
    }
  };
