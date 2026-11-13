import { apiFetch } from '@/lib/api';
import { store } from '@/redux/store';
import type {
  UpdateWeighingSessionPayload,
  WeighingAuditRecord,
  WeighingPermissions,
  WeighingSession,
} from '@/types/features/weighing';

const BASE = '/spa/api/weighing';

function authHeaders(): Record<string, string> {
  const token = store.getState().auth.accessToken;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function fetchWeighingPermissions(): Promise<WeighingPermissions> {
  return apiFetch<WeighingPermissions>(`${BASE}/permissions`, {
    method: 'GET',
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
