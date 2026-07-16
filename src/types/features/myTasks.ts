/** Метка на карточке в списке «Мои задачи». */
export interface MyTaskLabel {
  id: number;
  name: string;
  color: string;
  boardId?: number;
}

/** Элемент `GET /spa/api/kanban/my-tasks` → `items[]`. */
export interface MyTaskItem {
  id: number;
  title: string;
  description: string | null;
  priority: string | null;
  dueDate: string | null;
  completedAt: string | null;
  borderColor: string | null;
  updatedAt: string;
  columnId: number;
  columnTitle: string;
  boardId: number;
  boardTitle: string;
  projectId: number;
  projectName: string;
  labels: MyTaskLabel[];
  checklistTotal: number;
  checklistDone: number;
  commentsCount: number;
  href: string;
}

/** Ответ `GET /spa/api/kanban/my-tasks`. */
export interface MyTasksListResponse {
  items: MyTaskItem[];
  page: number;
  pageSize: number;
  total: number;
}

/** Фильтр статуса выполнения. */
export type MyTasksCompletedFilter = 'all' | 'open' | 'done';

export interface MyTasksState {
  items: MyTaskItem[];
  page: number;
  pageSize: number;
  total: number;
  completedFilter: MyTasksCompletedFilter;
  loading: boolean;
  error: string | null;
}
