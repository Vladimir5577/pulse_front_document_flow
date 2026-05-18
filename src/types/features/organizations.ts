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

export interface OrganizationsState {
  items: OrganizationListItem[];
  pagination: OrganizationsPagination | null;
  search: string;
  page: number;
  pageSize: number;
  loading: boolean;
  error: string | null;
}
