import { apiFetch } from '@/lib/api';
import { store } from '@/redux/store';
import type { WeighingAuditJournalResponse } from '@/types/features/weighing';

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
