export type VacancyFeedbackStatus =
  | 'new'
  | 'viewed'
  | 'invited'
  | 'rejected'
  | 'archived';

/** Краткий объект из GET /spa/api/vacancy-applications */
export interface VacancyFeedbackListItem {
  id: number;
  vacancyId: number;
  vacancyTitleSnapshot: string;
  fio: string;
  status: VacancyFeedbackStatus | string;
  statusLabel: string;
  createdAt: string;
}

export interface VacancyFeedbackResume {
  originalName: string;
  mimeType: string;
  size: number;
  sizeLabel: string;
  url: string;
}

/** Полный объект из GET /spa/api/vacancy-applications/{id} */
export interface VacancyFeedbackDetail extends VacancyFeedbackListItem {
  vacancySlug: string;
  phone: string;
  email: string;
  coverLetter: string | null;
  adminComment: string | null;
  updatedAt: string;
  resume: VacancyFeedbackResume | null;
}

export interface VacancyFeedbackPagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export interface VacancyFeedbackListApiResponse {
  items: VacancyFeedbackListItem[];
  pagination: VacancyFeedbackPagination;
}

export interface VacancyFeedbackDetailApiResponse {
  data: VacancyFeedbackDetail;
}

export interface VacancyFeedbackFilters {
  search: string;
  status: string;
  vacancyId: string;
  dateFrom: string;
  dateTo: string;
}

export interface VacancyFeedbackUpdatePayload {
  status?: string;
  adminComment?: string | null;
}

export interface VacanciesFeedbackState {
  items: VacancyFeedbackListItem[];
  page: number;
  pageSize: number;
  total: number;
  filters: VacancyFeedbackFilters;
  loading: boolean;
  error: string | null;
  selectedFeedbackId: number | null;
  detail: VacancyFeedbackDetail | null;
  detailLoading: boolean;
  detailError: string | null;
  updateLoading: boolean;
  updateError: string | null;
}
