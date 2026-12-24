import { apiFetch, isApiError } from '@/lib/api';
import { downloadAuthedFile } from '@/lib/download';
import { i18n } from '@/localization';
import { store } from '@/redux/store';
import type {
  AnalyticsAvailableBoardsApiResponse,
  AnalyticsMetricNoteNode,
  AnalyticsReportChangePeriodApiResponse,
  AnalyticsReportConfirmApiResponse,
  AnalyticsReportCreateApiResponse,
  AnalyticsReportDeleteApiResponse,
  AnalyticsReportDetailApiResponse,
  AnalyticsReportListFilters,
  AnalyticsReportsListApiResponse,
  AnalyticsReportTemplateApiResponse,
  AnalyticsReportUpdateApiResponse,
  BuhReportGenerateResponse,
  BuhReportPreviewResponse,
  CitizenAppealsReportGenerateResponse,
  CitizenAppealsReportPreviewResponse,
  CitizenAppealsReportSectionKey,
  ClientsDepartmentReportGenerateResponse,
  ClientsDepartmentReportPreviewResponse,
  HrReportGenerateResponse,
  HrReportPreviewResponse,
  MechanicsReportGenerateResponse,
  MechanicsReportPreviewResponse,
} from '@/types/features/analyticsReports';

const BASE = '/spa/api/analytics/reports';
const BUH_BASE = '/spa/api/analytics/admin/buh-reports';
const MECHANICS_BASE = '/spa/api/analytics/admin/mechanics-reports';
const CLIENTS_DEPARTMENT_BASE = '/spa/api/analytics/admin/clients-department-reports';
const CITIZEN_APPEALS_BASE = '/spa/api/analytics/admin/citizen-appeals-reports';
const HR_BASE = '/spa/api/analytics/admin/hr-reports';

function requestWithBase<T>(
  base: string,
  path: string,
  init?: { method?: string; body?: unknown },
): Promise<T> {
  const accessToken = store.getState().auth.accessToken;
  const headers: Record<string, string> = {};
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }
  if (init?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  return apiFetch<T>(`${base}${path}`, {
    method: init?.method ?? 'GET',
    credentials: 'include',
    headers,
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
}

function reportRequest<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  return requestWithBase<T>(BASE, path, init);
}

export function formatReportApiError(error: unknown, fallback: string): string {
  if (isApiError(error)) {
    const translated = error.message ? i18n(error.message) : '';
    if (translated) {
      return translated;
    }
    if (error.status === 500) {
      return `${fallback} (HTTP 500 — проверьте бэкенд Symfony и БД)`;
    }
    if (error.status === 502 || error.status === 503 || error.status === 504) {
      return `${fallback} (HTTP ${error.status} — недоступен бэкенд или прокси)`;
    }
    return error.status ? `${fallback} (HTTP ${error.status})` : fallback;
  }
  if (error instanceof Error && error.message) {
    return i18n(error.message);
  }
  return fallback;
}

export function fetchAnalyticsReportsListApi(
  page: number,
  pageSize: number,
  filters: AnalyticsReportListFilters,
): Promise<AnalyticsReportsListApiResponse> {
  const query = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });
  if (filters.boardId !== null) query.set('board_id', String(filters.boardId));
  if (filters.status) query.set('status', filters.status);

  return reportRequest<AnalyticsReportsListApiResponse>(`?${query.toString()}`);
}

export function fetchAnalyticsAvailableBoardsApi(): Promise<AnalyticsAvailableBoardsApiResponse> {
  return reportRequest<AnalyticsAvailableBoardsApiResponse>('/available-boards');
}

export function fetchAnalyticsReportTemplate(
  boardId: number,
): Promise<AnalyticsReportTemplateApiResponse> {
  return reportRequest<AnalyticsReportTemplateApiResponse>(`/boards/${boardId}/template`);
}

export function createAnalyticsReport(payload: {
  boardId: number;
  values: Record<string, string>;
  notes: Record<string, AnalyticsMetricNoteNode[]>;
}): Promise<AnalyticsReportCreateApiResponse> {
  return reportRequest<AnalyticsReportCreateApiResponse>('', { method: 'POST', body: payload });
}

export function fetchAnalyticsReportDetail(
  id: number,
  includePeriods = false,
): Promise<AnalyticsReportDetailApiResponse> {
  return reportRequest<AnalyticsReportDetailApiResponse>(
    `/${id}${includePeriods ? '?include_periods=1' : ''}`,
  );
}

export function updateAnalyticsReport(
  id: number,
  payload: {
    values: Record<string, string>;
    notes: Record<string, AnalyticsMetricNoteNode[]>;
  },
): Promise<AnalyticsReportUpdateApiResponse> {
  return reportRequest<AnalyticsReportUpdateApiResponse>(`/${id}`, {
    method: 'PUT',
    body: payload,
  });
}

export function changeAnalyticsReportPeriod(
  id: number,
  periodId: number,
): Promise<AnalyticsReportChangePeriodApiResponse> {
  return reportRequest<AnalyticsReportChangePeriodApiResponse>(`/${id}/period`, {
    method: 'PATCH',
    body: { periodId },
  });
}

export function confirmAnalyticsReportApi(id: number): Promise<AnalyticsReportConfirmApiResponse> {
  return reportRequest<AnalyticsReportConfirmApiResponse>(`/${id}/confirm`, { method: 'POST' });
}

export function deleteAnalyticsReportApi(id: number): Promise<AnalyticsReportDeleteApiResponse> {
  return reportRequest<AnalyticsReportDeleteApiResponse>(`/${id}`, { method: 'DELETE' });
}

export function exportAnalyticsReportExcel(id: number): Promise<void> {
  return downloadAuthedFile(`${BASE}/${id}/export-excel`, `report_${id}.xlsx`);
}

export function previewBuhReport(payload: {
  dateFrom: string;
  dateTo: string;
  debitAccounts: string[];
  creditAccounts: string[];
  salaryAccounts: string[];
  taxesAccounts: string[];
  cashflowAccounts: string[];
}): Promise<BuhReportPreviewResponse> {
  return requestWithBase<BuhReportPreviewResponse>(BUH_BASE, '/preview', {
    method: 'POST',
    body: payload,
  });
}

export function generateBuhReport(payload: {
  dateFrom: string;
  dateTo: string;
  debitAccounts: string[];
  creditAccounts: string[];
  salaryAccounts: string[];
  taxesAccounts: string[];
  cashflowAccounts: string[];
  confirm: boolean;
}): Promise<BuhReportGenerateResponse> {
  return requestWithBase<BuhReportGenerateResponse>(BUH_BASE, '/generate', {
    method: 'POST',
    body: payload,
  });
}

export function previewMechanicsReport(payload: {
  dateFrom: string;
  dateTo: string;
  fuelAccounts: string[];
  lubricantsAccounts: string[];
}): Promise<MechanicsReportPreviewResponse> {
  return requestWithBase<MechanicsReportPreviewResponse>(MECHANICS_BASE, '/preview', {
    method: 'POST',
    body: payload,
  });
}

export function generateMechanicsReport(payload: {
  dateFrom: string;
  dateTo: string;
  fuelAccounts: string[];
  lubricantsAccounts: string[];
  confirm: boolean;
}): Promise<MechanicsReportGenerateResponse> {
  return requestWithBase<MechanicsReportGenerateResponse>(MECHANICS_BASE, '/generate', {
    method: 'POST',
    body: payload,
  });
}

export function previewClientsDepartmentReport(payload: {
  dateFrom: string;
  dateTo: string;
}): Promise<ClientsDepartmentReportPreviewResponse> {
  return requestWithBase<ClientsDepartmentReportPreviewResponse>(CLIENTS_DEPARTMENT_BASE, '/preview', {
    method: 'POST',
    body: payload,
  });
}

export function generateClientsDepartmentReport(payload: {
  dateFrom: string;
  dateTo: string;
  confirm: boolean;
}): Promise<ClientsDepartmentReportGenerateResponse> {
  return requestWithBase<ClientsDepartmentReportGenerateResponse>(CLIENTS_DEPARTMENT_BASE, '/generate', {
    method: 'POST',
    body: payload,
  });
}

export function previewCitizenAppealsReport(payload: {
  dateFrom: string;
  dateTo: string;
  sections: CitizenAppealsReportSectionKey[];
}): Promise<CitizenAppealsReportPreviewResponse> {
  return requestWithBase<CitizenAppealsReportPreviewResponse>(CITIZEN_APPEALS_BASE, '/preview', {
    method: 'POST',
    body: payload,
  });
}

export function generateCitizenAppealsReport(payload: {
  dateFrom: string;
  dateTo: string;
  sections: CitizenAppealsReportSectionKey[];
  confirm: boolean;
}): Promise<CitizenAppealsReportGenerateResponse> {
  return requestWithBase<CitizenAppealsReportGenerateResponse>(CITIZEN_APPEALS_BASE, '/generate', {
    method: 'POST',
    body: payload,
  });
}

export function previewHrReport(payload: {
  dateFrom: string;
  dateTo: string;
}): Promise<HrReportPreviewResponse> {
  return requestWithBase<HrReportPreviewResponse>(HR_BASE, '/preview', {
    method: 'POST',
    body: payload,
  });
}

export function generateHrReport(payload: {
  dateFrom: string;
  dateTo: string;
  confirm: boolean;
}): Promise<HrReportGenerateResponse> {
  return requestWithBase<HrReportGenerateResponse>(HR_BASE, '/generate', {
    method: 'POST',
    body: payload,
  });
}
