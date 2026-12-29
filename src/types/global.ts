/** Kanban-проект в ответе GET /spa/api/me (пункт меню SPA). */
export interface KanbanProjectNavItem {
  id: number;
  name: string;
  description: string | null;
  isOwner: boolean;
  isProjectAdmin: boolean;
  entryBoardId: number | null;
  entryHref: string;
  folderId?: number | null;
  position?: number;
}

export interface User {
  id: number;
  login: string;
  roles: string[];
  lastname: string;
  firstname: string;
  patronymic: string;
  respectname: string;
  avatarUrl: string | null;
  projects: KanbanProjectNavItem[];
}

export type UserApi = Omit<User, 'respectname'> & {
  /** Legacy-поле ответа GET /spa/api/me. */
  avatar?: string | null;
};

export interface AuthState {
  sessionId: string | null;
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isRefreshTokenInFlight: boolean;
  loading: boolean;
  error: string | null;
}

export interface LoginApiResponse {
  token: string;
  refresh_token: string;
}

/** Экземпляр DocsAPI.DocEditor (OnlyOffice). */
export interface DocsEditor {
  destroyEditor: () => void;
  refreshFile?: (config: object) => void;
}

declare global {
  interface Window {
    DocsAPI?: {
      DocEditor: new (id: string, config: object) => DocsEditor;
    };
  }
}
