import { apiFetch } from '@/lib/api';
import { store } from '@/redux/store';
import type {
  UpdateWeighingSessionPayload,
  WeighingAuditRecord,
  WeighingBulkResult,
  WeighingJournalPreferences,
  WeighingSession,
} from '@/types/features/weighing';

const BASE = '/spa/api/weighing';

function authHeaders(): Record<string, string> {
  const token = store.getState().auth.accessToken;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function restoreWeighingSession(id: number): Promise<void> {
  await apiFetch<null>(`${BASE}/sessions/${id}/restore`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders(),
  });
}

export async function updateWeighingSession(
  id: number,
  payload: UpdateWeighingSessionPayload,
): Promise<WeighingSession> {
  return apiFetch<WeighingSession>(`${BASE}/sessions/${id}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
    },
    body: JSON.stringify(payload),
  });
}

export async function fetchWeighingSessionAudit(id: number): Promise<WeighingAuditRecord[]> {
  const response = await apiFetch<{ items: WeighingAuditRecord[] }>(
    `${BASE}/sessions/${id}/audit`,
    {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders(),
    },
  );

  return response.items;
}

export async function bulkSessionAction(
  action: 'cancel' | 'restore',
  ids: number[],
): Promise<WeighingBulkResult> {
  return apiFetch<WeighingBulkResult>(`${BASE}/sessions/bulk`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
    },
    body: JSON.stringify({ action, ids }),
  });
}

export async function fetchJournalPreferences(): Promise<WeighingJournalPreferences> {
  return apiFetch<WeighingJournalPreferences>(`${BASE}/journal/preferences`, {
    method: 'GET',
    credentials: 'include',
    headers: authHeaders(),
  });
}

export async function saveJournalPreferences(
  preferences: WeighingJournalPreferences,
): Promise<WeighingJournalPreferences> {
  return apiFetch<WeighingJournalPreferences>(`${BASE}/journal/preferences`, {
    method: 'PUT',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
    },
    body: JSON.stringify(preferences),
  });
}
