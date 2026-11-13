import { apiFetch } from '@/lib/api';
import { store } from '@/redux/store';
import type {
  WeighingDictionaryRecord,
  WeighingDocumentKind,
  WeighingInvoiceDocument,
  WeighingReportCatalogResponse,
  WeighingReportDefinition,
  WeighingReportSettings,
  WeighingSession,
  WeighingSessionListResponse,
  WeighingTorg12Document,
  WeighingTTNDocument,
} from '@/types/features/weighing';

const BASE = '/spa/api/weighing';

function authHeaders(): Record<string, string> {
  const token = store.getState().auth.accessToken;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function fetchReportCatalog(): Promise<WeighingReportDefinition[]> {
  const response = await apiFetch<WeighingReportCatalogResponse>(`${BASE}/reports`, {
    method: 'GET',
    credentials: 'include',
    headers: authHeaders(),
  });

  return response.items;
}

export async function fetchReportSettings(): Promise<WeighingReportSettings> {
  return apiFetch<WeighingReportSettings>(`${BASE}/reports/settings`, {
    method: 'GET',
    credentials: 'include',
    headers: authHeaders(),
  });
}

export async function saveReportSettings(
  payload: WeighingReportSettings,
): Promise<WeighingReportSettings> {
  return apiFetch<WeighingReportSettings>(`${BASE}/reports/settings`, {
    method: 'PUT',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
    },
    body: JSON.stringify(payload),
  });
}

export async function fetchSessionsForReport(params: {
  search?: string;
  pageSize?: number;
}): Promise<WeighingSessionListResponse> {
  const query = new URLSearchParams({
    status: 'all',
    page: '1',
    pageSize: String(params.pageSize ?? 10),
  });
  if (params.search?.trim()) {
    query.set('search', params.search.trim());
  }

  return apiFetch<WeighingSessionListResponse>(`${BASE}/sessions?${query.toString()}`, {
    method: 'GET',
    credentials: 'include',
    headers: authHeaders(),
  });
}

export type WeighingSessionDocument =
  | WeighingTTNDocument
  | WeighingTorg12Document
  | WeighingInvoiceDocument;

export async function fetchSessionDocument(
  sessionId: number,
  kind: WeighingDocumentKind,
): Promise<WeighingSessionDocument> {
  return apiFetch<WeighingSessionDocument>(
    `${BASE}/sessions/${sessionId}/documents/${kind}`,
    {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders(),
    },
  );
}

export async function saveSessionDocument(
  sessionId: number,
  kind: WeighingDocumentKind,
  payload: Record<string, unknown>,
): Promise<WeighingSessionDocument> {
  return apiFetch<WeighingSessionDocument>(
    `${BASE}/sessions/${sessionId}/documents/${kind}`,
    {
      method: 'PUT',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders(),
      },
      body: JSON.stringify(payload),
    },
  );
}

export async function fetchReportFavorites(): Promise<string[]> {
  const response = await apiFetch<{ items: string[] }>(`${BASE}/reports/favorites`, {
    method: 'GET',
    credentials: 'include',
    headers: authHeaders(),
  });
  return response.items;
}

export async function setReportFavorite(code: string, favorite: boolean): Promise<void> {
  await apiFetch<null>(`${BASE}/reports/${code}/favorite`, {
    method: 'PUT',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
    },
    body: JSON.stringify({ favorite }),
  });
}

export function buildReportUrl(
  code: string,
  params: Record<string, string | number | undefined | null>,
  format: 'html' | 'xlsx' = 'html',
): string {
  const query = new URLSearchParams({ format });
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') {
      continue;
    }
    query.set(key, String(value));
  }

  return `${BASE}/reports/${code}/run?${query.toString()}`;
}

/** Человекочитаемое имя рейса для заголовков и имени файла. */
export function sessionLabel(session: WeighingSession): string {
  return `№${session.id} · ${session.transportNumber}`;
}

export interface DictionaryOption {
  id: number;
  name: string;
}

/** Варианты справочника для мультифильтров отчётов (первые 200 записей). */
export async function fetchDictionaryOptions(code: string): Promise<DictionaryOption[]> {
  const response = await apiFetch<{ items: WeighingDictionaryRecord[] }>(
    `${BASE}/dictionaries/${code}?page=1&pageSize=200`,
    {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders(),
    },
  );

  return response.items.map((item) => ({
    id: item.id,
    name: typeof item.name === 'string' ? item.name : String(item.name ?? ''),
  }));
}
