import { apiFetch } from '@/lib/api';
import { store } from '@/redux/store';
import type {
  WeighingPassListResponse,
  WeighingReportCatalogResponse,
  WeighingSession,
  WeighingSessionListResponse,
} from '@/types/features/weighing';

const BASE = '/spa/api/weighing';

function authHeaders(): Record<string, string> {
  const token = store.getState().auth.accessToken;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function localDate(value: Date): string {
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${value.getFullYear()}-${month}-${day}`;
}

async function fetchSessions(query: Record<string, string>): Promise<WeighingSessionListResponse> {
  const params = new URLSearchParams({ page: '1', pageSize: '1', ...query });
  return apiFetch<WeighingSessionListResponse>(`${BASE}/sessions?${params.toString()}`, {
    method: 'GET',
    credentials: 'include',
    headers: authHeaders(),
  });
}

export interface WeighingOverviewSummary {
  open: number;
  closedToday: number;
  cancelledToday: number;
  total: number;
  activePasses: number;
  reports: number;
  recent: WeighingSession[];
}

export async function fetchWeighingOverview(): Promise<WeighingOverviewSummary> {
  const today = localDate(new Date());

  const [open, closedToday, cancelledToday, total, passes, reports, recent] = await Promise.all([
    fetchSessions({ status: 'open' }),
    fetchSessions({ status: 'closed', dateFrom: today, dateTo: today }),
    fetchSessions({ status: 'cancelled', dateFrom: today, dateTo: today }),
    fetchSessions({ status: 'all' }),
    apiFetch<WeighingPassListResponse>(`${BASE}/passes?status=active&page=1&pageSize=1`, {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders(),
    }),
    apiFetch<WeighingReportCatalogResponse>(`${BASE}/reports`, {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders(),
    }),
    apiFetch<WeighingSessionListResponse>(
      `${BASE}/sessions?status=all&sort=created&dir=desc&page=1&pageSize=6`,
      { method: 'GET', credentials: 'include', headers: authHeaders() },
    ),
  ]);

  return {
    open: open.total,
    closedToday: closedToday.total,
    cancelledToday: cancelledToday.total,
    total: total.total,
    activePasses: passes.total,
    reports: reports.items.length,
    recent: recent.items,
  };
}
