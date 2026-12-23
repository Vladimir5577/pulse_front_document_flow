/** Краткое представление организации в списке пользователей. */
export interface UserOrganizationRef {
  id: number;
  name: string;
  fullName: string;
}

/** Параметры сортировки `GET /spa/api/users`. */
export type UsersOrderBy = 'lastname' | 'created_at' | 'last_seen_at';
export type UsersOrder = 'ASC' | 'DESC';

/** Элемент списка `GET /spa/api/users`. */
export interface UserListItem {
  id: number;
  lastname: string;
  firstname: string;
  patronymic: string;
  login: string;
  phone: string;
  profession: string;
  status: string | null;
  statusLabel: string;
  organization: UserOrganizationRef | null;
  /** ISO 8601, дата последнего входа / активности */
  lastSeenAt: string | null;
  /** ISO 8601, дата создания пользователя */
  createdAt: string | null;
}

export interface UsersPagination {
  current_page: number;
  total_pages: number;
  total_items: number;
  items_per_page: number;
}

/** Элемент `GET /spa/api/users/roles`. */
export interface UserRoleItem {
  id: number;
  name: string;
  label: string;
  sortOrder: number;
}

/** Ответ `GET /spa/api/users/roles`. */
export interface UsersRolesListResponse {
  roles: UserRoleItem[];
}

/** Ответ `GET /spa/api/users`. */
export interface UsersListResponse {
  users: UserListItem[];
  pagination: UsersPagination;
  filters: {
    statusChoices: Record<string, string>;
  };
}

/** Роль пользователя в детальном профиле `GET /spa/api/users/{id}`. */
export interface UserRoleRef {
  id: number | null;
  name: string;
  label: string;
}

/** Краткое представление руководителя в профиле пользователя. */
export interface UserBossRef {
  id: number;
  fullName: string;
}

/** Полные данные пользователя `GET /spa/api/users/{id}`. */
export interface UserDetail {
  id: number;
  lastname: string | null;
  firstname: string | null;
  patronymic: string | null;
  login: string;
  phone: string | null;
  profession: string | null;
  description: string | null;
  status: string | null;
  statusLabel: string | null;
  organization: UserOrganizationRef | null;
  boss: UserBossRef | null;
  roles: UserRoleRef[];
  avatarUrl: string | null;
  avatarOriginalUrl: string | null;
  lastSeenAt: string | null;
  createdAt: string | null;
}

/** Ответ `GET /spa/api/users/{id}`. */
export interface UserViewResponse {
  user: UserDetail;
}

/** Фильтры списка пользователей, синхронизируемые с URL на `/users`. */
export interface UsersListFilters {
  search: string;
  organizationId: number | null;
  roleId: number | null;
}

/** Сортировка списка пользователей, синхронизируемая с URL на `/users`. */
export interface UsersListSort {
  orderBy: UsersOrderBy;
  order: UsersOrder;
}

export interface UsersState {
  items: UserListItem[];
  pagination: UsersPagination | null;
  search: string;
  /** null — все организации */
  organizationId: number | null;
  /** null — все роли */
  roleId: number | null;
  page: number;
  pageSize: number;
  orderBy: UsersOrderBy;
  order: UsersOrder;
  loading: boolean;
  error: string | null;
  rolesList: UserRoleItem[];
  rolesListLoading: boolean;
  rolesListError: string | null;
  /** Детальный просмотр пользователя. */
  view: {
    data: UserDetail | null;
    loading: boolean;
    error: string | null;
  };
}
