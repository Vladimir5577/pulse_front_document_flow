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

export interface CallsStatsDepartment {
  code: string;
  name: string;
}

export interface CallsStatsDepartmentsApiResponse {
  items: CallsStatsDepartment[];
}

export interface CallsStatsMetricGroup {
  count: number;
  maxPerDay: number;
  durationSec: number;
  durationFormatted: string;
}

export interface CallsStatsDepartmentReport {
  code: string;
  name: string;
  total: CallsStatsMetricGroup;
  answered: CallsStatsMetricGroup;
  noAnswer: CallsStatsMetricGroup;
  byDisposition: Record<string, number>;
}

export interface CallsStatsReport {
  period: {
    dateFrom: string;
    dateTo: string;
  };
  meta: {
    totalCdrFetched: number;
    daysCount: number;
    cached: boolean;
    generatedAt: string;
  };
  departments: CallsStatsDepartmentReport[];
  summary: {
    total: CallsStatsMetricGroup;
    answered: CallsStatsMetricGroup;
    noAnswer: CallsStatsMetricGroup;
    byDisposition: Record<string, number>;
  };
  formattedText: string;
}

export interface CallsStatsQuerySnapshot {
  dateFrom: string;
  dateTo: string;
  /** `null` — все подразделения из справочника; массив — явный выбор. */
  numbers: string[] | null;
}

export interface CitizenAppealsCallsStatsState {
  departments: CallsStatsDepartment[];
  departmentsLoading: boolean;
  departmentsLoaded: boolean;
  departmentsError: string | null;
  dateFrom: string;
  dateTo: string;
  /** `null` означает «выбраны все подразделения». */
  selectedCodes: string[] | null;
  report: CallsStatsReport | null;
  lastQuery: CallsStatsQuerySnapshot | null;
  loading: boolean;
  error: string | null;
}

export interface CallRecordItem {
  uniqueid: string;
  linkedid: string;
  calldate: string;
  src: string;
  dst: string;
  disposition: string;
  durationSec: number;
  durationFormatted: string;
  billsec: number;
  billsecFormatted: string;
  hasRecording: boolean;
  audioUrl?: string;
}

export interface CallRecordsSummary {
  total: number;
  answered: number;
  noAnswer: number;
  byDisposition: Record<string, number>;
  uniqueCallers: number;
  totalDurationSec: number;
  totalDurationFormatted: string;
  totalBillsec: number;
  totalBillsecFormatted: string;
}

export interface CallRecordsResponse {
  date: string;
  number: string;
  departmentName: string;
  cached: boolean;
  total: number;
  truncated: boolean;
  summary: CallRecordsSummary;
  items?: CallRecordItem[];
}

export interface CitizenAppealsCallRecordsState {
  date: string;
  number: string;
  data: CallRecordsResponse | null;
  loading: boolean;
  error: string | null;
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
  callsStats: CitizenAppealsCallsStatsState;
  callRecords: CitizenAppealsCallRecordsState;
}
