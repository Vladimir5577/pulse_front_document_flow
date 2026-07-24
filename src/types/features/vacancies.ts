export interface VacancyChoice {
  value: string;
  label: string;
}

/** Краткий объект из GET /spa/api/vacancies */
export interface VacancyListItem {
  id: number;
  slug: string;
  title: string;
  salary: string | null;
  city: VacancyChoice;
  isPublished: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface VacancyBodyBlock {
  type: VacancyChoice;
  items: string[];
}

/** Полный объект из GET /spa/api/vacancies/{id} */
export interface VacancyDetail extends VacancyListItem {
  employmentType: VacancyChoice;
  schedule: VacancyChoice;
  experience: VacancyChoice;
  shortDescription: string | null;
  bodyBlocks: VacancyBodyBlock[];
  contactEmail: string | null;
  contactPhone: string | null;
  updatedAt: string;
}

export interface VacancyPagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export interface VacancyListApiResponse {
  items: VacancyListItem[];
  pagination: VacancyPagination;
}

export interface VacancyDetailApiResponse {
  data: VacancyDetail;
}

export interface VacancyFilters {
  search: string;
  city: string;
  employmentType: string;
  experience: string;
  /** '' | '1' | '0' — табы статуса публикации */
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
  selectedVacancyId: number | null;
  detail: VacancyDetail | null;
  detailLoading: boolean;
  detailError: string | null;
  publishLoading: boolean;
  saveLoading: boolean;
  saveError: string | null;
}
