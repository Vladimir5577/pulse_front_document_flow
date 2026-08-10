import type { ProjectUserRef } from '@/types/features/projects';

/** Параметры сортировки `GET /spa/api/kanban/projects`. */
export type ProjectsListOrderBy =
  | 'name'
  | 'created_at'
  | 'members_count'
  | 'boards_count'
  | 'tasks_count';

export type ProjectsListOrder = 'ASC' | 'DESC';

/** Фильтр статуса: `active` | `deleted` | `all`. */
export type ProjectsListStatus = 'active' | 'deleted' | 'all';

/** Элемент списка `GET /spa/api/kanban/projects` (справочник). */
export interface ProjectListItem {
  id: number;
  name: string;
  description: string | null;
  createdAt: string;
  membersCount: number;
  boardsCount: number;
  tasksCount: number;
  status: 'active' | 'deleted';
  deletedAt: string | null;
  owner: ProjectUserRef | null;
}

export interface ProjectsListPagination {
  currentPage: number;
  totalPages: number;
  total: number;
  limit: number;
}

/** Ответ `GET /spa/api/kanban/projects`. */
export interface ProjectsListResponse {
  projects: ProjectListItem[];
  pagination: ProjectsListPagination;
}

export interface ProjectsListState {
  items: ProjectListItem[];
  pagination: ProjectsListPagination | null;
  search: string;
  status: ProjectsListStatus;
  page: number;
  pageSize: number;
  orderBy: ProjectsListOrderBy;
  order: ProjectsListOrder;
  loading: boolean;
  error: string | null;
}
