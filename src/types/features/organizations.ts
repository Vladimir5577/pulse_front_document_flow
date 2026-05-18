/** Элемент списка `GET /spa/api/organizations`. */
export interface OrganizationListItem {
  id: number;
  name: string;
  fullName: string | null;
  legalAddress: string;
  actualAddress: string;
  phone: string;
  email: string;
}

export interface OrganizationsPagination {
  current_page: number;
  total_pages: number;
  total_items: number;
  items_per_page: number;
}

/** Ответ `GET /spa/api/organizations`. */
export interface OrganizationsListResponse {
  organizations: OrganizationListItem[];
  pagination: OrganizationsPagination;
}

// ---------------------------------------------------------------------------
// Organization view  `GET /spa/api/organizations/{id}`
// ---------------------------------------------------------------------------

export type OrganizationType = 'organization' | 'filial' | 'department';

/** Краткое представление организации (родитель / дочерняя). */
export interface OrganizationRef {
  id: number;
  name: string;
  fullName: string | null;
}

/** Дочерняя организация (рекурсивно до 3 уровней). */
export interface OrganizationChild extends OrganizationRef {
  childOrganizations: OrganizationChild[];
}

/** Пользователь, привязанный к организации. */
export interface OrganizationUser {
  id: number;
  fullName: string;
  profession: string | null;
  status: string | null;
  statusLabel: string | null;
}

/** Полные данные организации `GET /spa/api/organizations/{id}`. */
export interface OrganizationDetail {
  id: number;
  type: OrganizationType;
  typeLabel: string;
  name: string;
  fullName: string | null;
  description: string | null;
  legalAddress: string | null;
  actualAddress: string | null;
  phone: string | null;
  email: string | null;
  inn: string | null;
  kpp: string | null;
  ogrn: string | null;
  registrationDate: string | null;
  registrationOrgan: string | null;
  bankName: string | null;
  bik: string | null;
  bankAccount: string | null;
  taxType: string | null;
  taxTypeLabel: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  parent: OrganizationRef | null;
  childOrganizations: OrganizationChild[];
}

/** Ответ `GET /spa/api/organizations/{id}`. */
export interface OrganizationViewResponse {
  organization: OrganizationDetail;
  users: OrganizationUser[];
}

// ---------------------------------------------------------------------------
// Redux state
// ---------------------------------------------------------------------------

export interface OrganizationsState {
  items: OrganizationListItem[];
  pagination: OrganizationsPagination | null;
  search: string;
  page: number;
  pageSize: number;
  loading: boolean;
  error: string | null;

  /** Детальный просмотр организации. */
  view: {
    data: OrganizationDetail | null;
    users: OrganizationUser[];
    loading: boolean;
    error: string | null;
  };
}
