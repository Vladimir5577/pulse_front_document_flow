/** Kanban-проект в ответе GET /spa/api/me (пункт меню SPA). */
export interface KanbanProjectNavItem {
  id: number;
  name: string;
  description: string | null;
  isOwner: boolean;
  isProjectAdmin: boolean;
  entryBoardId: number | null;
  entryHref: string;
}

export interface User {
  id: number;
  login: string;
  roles: string[];
  lastname: string;
  firstname: string;
  patronymic: string;
  respectname: string;
  projects: KanbanProjectNavItem[];
}

export type UserApi = Omit<User, 'respectname'>;

export interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  loading: boolean;
  error: string | null;
}

export interface LoginApiResponse {
  token: string;
  refresh_token: string;
}

export interface KanbanTaskItem {
  id: string;
  title: string;
  columnId: number;
}

export interface KanbanColumnItem {
  id: number;
  color: string;
  title: string;
}

export interface KanbanState {
  columns: KanbanColumnItem[];
  tasks: KanbanTaskItem[];
}