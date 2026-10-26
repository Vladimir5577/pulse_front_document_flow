/** Карточка в `GET /spa/api/kanban/tasks` → items[]. */
export interface TaskListItem {
  id: number;
  title: string;
  priority: string | null;
  dueDate: string | null;
  borderColor: string | null;
  parentId: number | null;
  parentTitle: string | null;
  column: { id: number; title: string };
  board: { id: number; title: string };
  project: { id: number; name: string };
  createdAt: string;
  completedAt: string | null;
  archivedAt: string | null;
  isArchived: boolean;
  estimateMinutes: number | null;
  loggedMinutes: number;
  assignees: TaskCollaborant[] | null;
}

/** Ответ `GET /spa/api/kanban/tasks`. `trackedMinutes` есть только при фильтре записи времени. */
export interface TaskListResponse {
  items: TaskListItem[];
  total: number;
  trackedMinutes?: number;
}

export type TasksCompletedFilter = 'false' | 'true' | 'all';
export type TasksArchivedFilter = 'false' | 'true' | 'all';
export type TasksKindFilter = '' | 'task' | 'subtask';
export type TasksSortColumn = 'title' | 'createdAt' | 'completedAt' | 'priority';
export type TasksSortOrder = 'asc' | 'desc';

export interface TasksSort {
  column: TasksSortColumn;
  order: TasksSortOrder;
}

export interface TasksFilters {
  search: string;
  projectId: string;
  priority: string;
  authorId: string;
  assigneeId: string;
  completed: TasksCompletedFilter;
  archived: TasksArchivedFilter;
  kind: TasksKindFilter;
  dueFrom: string;
  dueTo: string;
  trackedFrom: string;
  trackedTo: string;
  createdFrom: string;
  createdTo: string;
  completedFrom: string;
  completedTo: string;
  archivedFrom: string;
  archivedTo: string;
}

export type TasksTableColumnId =
  | 'title'
  | 'assignee'
  | 'priority'
  | 'project'
  | 'column'
  | 'dueDate'
  | 'time'
  | 'createdAt'
  | 'completedAt'
  | 'type';

export const TASKS_PAGE_SIZE = 10;
export const TASKS_COLLABORANTS_PAGE_SIZE = 20;

export interface TaskCollaborant {
  id: number;
  login: string;
  lastname: string;
  firstname: string;
  patronymic?: string | null;
  avatarName?: string | null;
}

export interface TaskCollaborantsResponse {
  items: TaskCollaborant[];
  total: number;
}

export interface TasksListState {
  items: TaskListItem[];
  total: number;
  page: number;
  pageSize: number;
  filters: TasksFilters;
  sort: TasksSort;
  loading: boolean;
  error: string | null;
  /** Минуты записей в окне фильтра. null — фильтр не выбран. */
  trackedMinutes: number | null;
}
