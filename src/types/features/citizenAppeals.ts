export interface CitizenAppealChoice {
  value: string;
  label: string;
}

export interface CitizenAppealListItem {
  id: number;
  publicId: string;
  fio: string;
  phone: string | null;
  appealType: CitizenAppealChoice;
  city: CitizenAppealChoice;
  status: CitizenAppealChoice;
  createdAt: string;
}

export interface CitizenAppealFile {
  id: number;
  originalName: string;
  mimeType: string;
  fileSize: number;
  fileSizeFormatted: string;
  viewUrl: string;
  downloadUrl: string;
}

export interface CitizenAppealDetail extends CitizenAppealListItem {
  email: string | null;
  address: string;
  message: string | null;
  replyTo: string;
  adminComment: string | null;
  updatedAt: string;
  files: CitizenAppealFile[];
}

export interface CitizenAppealPagination {
  current_page: number;
  total_pages: number;
  total_items: number;
  items_per_page: number;
}

export interface CitizenAppealListApiResponse {
  items: CitizenAppealListItem[];
  pagination: CitizenAppealPagination;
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
  filters: CitizenAppealFilters;
  loading: boolean;
  error: string | null;
  detail: CitizenAppealDetail | null;
  detailLoading: boolean;
  detailError: string | null;
  updateLoading: boolean;
  updateError: string | null;
}
