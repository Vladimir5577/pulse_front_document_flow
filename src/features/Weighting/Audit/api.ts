import { apiFetch } from '@/lib/api';
import { store } from '@/redux/store';
import type {
  WeighingAuditJournalResponse,
  WeighingDictionaryAuditResponse,
  WeighingLoginAuditResponse,
  WeighingSettingsAuditResponse,
} from '@/types/features/weighing';

const BASE = '/spa/api/weighing';

function authHeaders(): Record<string, string> {
  const token = store.getState().auth.accessToken;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export interface AuditJournalParams {
  action?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
}

export async function fetchAuditJournal(
  params: AuditJournalParams,
): Promise<WeighingAuditJournalResponse> {
  const query = new URLSearchParams({
    page: String(params.page ?? 1),
    pageSize: String(params.pageSize ?? 25),
  });
  if (params.action && params.action !== 'all') {
    query.set('action', params.action);
  }
  if (params.search?.trim()) {
    query.set('search', params.search.trim());
  }
  if (params.dateFrom) {
    query.set('dateFrom', params.dateFrom);
  }
  if (params.dateTo) {
    query.set('dateTo', params.dateTo);
  }

  return apiFetch<WeighingAuditJournalResponse>(`${BASE}/audit?${query.toString()}`, {
    method: 'GET',
    credentials: 'include',
    headers: authHeaders(),
  });
}

export async function fetchSettingsAudit(params: {
  page?: number;
  pageSize?: number;
}): Promise<WeighingSettingsAuditResponse> {
  const query = new URLSearchParams({
    page: String(params.page ?? 1),
    pageSize: String(params.pageSize ?? 10),
  });
  return apiFetch<WeighingSettingsAuditResponse>(`${BASE}/settings-audit?${query.toString()}`, {
    method: 'GET',
    credentials: 'include',
    headers: authHeaders(),
  });
}

export async function fetchLoginAudit(params: {
  result?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
}): Promise<WeighingLoginAuditResponse> {
  const query = new URLSearchParams({
    page: String(params.page ?? 1),
    pageSize: String(params.pageSize ?? 10),
  });
  if (params.result && params.result !== 'all') {
    query.set('result', params.result);
  }
  if (params.search?.trim()) {
    query.set('search', params.search.trim());
  }
  if (params.dateFrom) {
    query.set('dateFrom', params.dateFrom);
  }
  if (params.dateTo) {
    query.set('dateTo', params.dateTo);
  }
  return apiFetch<WeighingLoginAuditResponse>(`${BASE}/login-audit?${query.toString()}`, {
    method: 'GET',
    credentials: 'include',
    headers: authHeaders(),
  });
}

export async function fetchDictionaryAudit(params: {
  code?: string;
  action?: string;
  page?: number;
  pageSize?: number;
}): Promise<WeighingDictionaryAuditResponse> {
  const query = new URLSearchParams({
    page: String(params.page ?? 1),
    pageSize: String(params.pageSize ?? 25),
  });
  if (params.code?.trim()) {
    query.set('code', params.code.trim());
  }
  if (params.action && params.action !== 'all') {
    query.set('action', params.action);
  }

  return apiFetch<WeighingDictionaryAuditResponse>(
    `${BASE}/dictionary-audit?${query.toString()}`,
    {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders(),
    },
  );
}
