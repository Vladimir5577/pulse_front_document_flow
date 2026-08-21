export interface CitizenAppealListItem {
  id: number;
  publicId: string;
  fio: string;
  appealType: string;
  appealTypeLabel: string;
  city: string;
  status: string;
  statusLabel: string;
  createdAt: string;
  /** Превью текста обращения (опционально, зависит от бэкенда). */
  messagePreview?: string | null;
  /** Полный текст, если бэкенд отдаёт его в списке (fallback для превью). */
  message?: string | null;
  /** Количество приложенных файлов (опционально, зависит от бэкенда). */
  filesCount?: number;
  /** Количество комментариев (опционально, зависит от бэкенда). */
  commentsCount?: number;
}

/** Поля, по которым список можно сортировать на бэкенде. */
export type CitizenAppealSortField = 'id' | 'city' | 'status';

export type CitizenAppealSortOrder = 'asc' | 'desc';

export interface CitizenAppealSort {
  field: CitizenAppealSortField;
  order: CitizenAppealSortOrder;
}

export interface CitizenAppealFile {
  id: number;
  originalName: string;
  mimeType: string;
  fileSize: number;
  sizeLabel: string;
  url: string;
}

export interface CitizenAppealDetail extends CitizenAppealListItem {
  phone: string | null;
  email: string | null;
  address: string;
  message: string | null;
  replyTo: string;
  adminComment: string | null;
  updatedAt: string;
  files: CitizenAppealFile[];
}

export interface CitizenAppealPagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export interface CitizenAppealListApiResponse {
  items: CitizenAppealListItem[];
  pagination: CitizenAppealPagination;
  newAppealsCount: number;
}

export interface CitizenAppealDetailApiResponse {
  data: CitizenAppealDetail;
}

export interface CitizenAppealFilters {
  search: string;
  status: string;
  city: string;
  appealType: string;
  dateFrom: string;
  dateTo: string;
}

export interface CitizenAppealUpdatePayload {
  status?: string;
  adminComment?: string | null;
}

export interface CitizenAppealsState {
  items: CitizenAppealListItem[];
  page: number;
  pageSize: number;
  total: number;
  newAppealsCount: number;
  filters: CitizenAppealFilters;
  sort: CitizenAppealSort;
  loading: boolean;
  error: string | null;
  selectedAppealId: number | null;
  detail: CitizenAppealDetail | null;
  detailLoading: boolean;
  detailError: string | null;
  updateLoading: boolean;
  updateError: string | null;
}
