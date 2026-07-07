export interface VacancyChoice {
  value: string;
  label: string;
}

export interface VacancyListItem {
  id: number;
  title: string;
  salary: string | null;
  city: VacancyChoice;
  employmentType: VacancyChoice;
  experience: VacancyChoice;
  isPublished: boolean;
  createdAt: string;
}

export interface VacancyBodyBlock {
  type: VacancyChoice;
  items: string[];
}

export interface VacancyDetail extends VacancyListItem {
  slug: string;
  schedule: VacancyChoice;
  shortDescription: string | null;
  bodyBlocks: VacancyBodyBlock[];
  contactEmail: string | null;
  contactPhone: string | null;
  sortOrder: number;
  updatedAt: string;
}

export interface VacancyPagination {
  current_page: number;
  total_pages: number;
  total_items: number;
  items_per_page: number;
}

export interface VacancyListApiResponse {
  items: VacancyListItem[];
  pagination: VacancyPagination;
}

export interface VacancyFilters {
  search: string;
  city: string;
  employmentType: string;
  experience: string;
  isPublished: string;
}

export interface VacancyBodyBlockPayload {
  type: string;
  items: string[];
}

export interface VacancyPayload {
  title: string;
  city: string;
  employmentType: string;
  schedule: string;
  experience: string;
  salary?: string | null;
  shortDescription?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  sortOrder?: number;
  isPublished?: boolean;
  bodyBlocks?: VacancyBodyBlockPayload[];
}

export interface VacanciesState {
  items: VacancyListItem[];
  page: number;
  pageSize: number;
  total: number;
  filters: VacancyFilters;
  loading: boolean;
  error: string | null;
  detail: VacancyDetail | null;
  detailLoading: boolean;
  detailError: string | null;
  createLoading: boolean;
  createError: string | null;
  updateLoading: boolean;
  updateError: string | null;
  publishLoading: boolean;
}
