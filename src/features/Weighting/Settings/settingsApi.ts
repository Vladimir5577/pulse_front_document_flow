import { apiFetch } from '@/lib/api';
import { store } from '@/redux/store';
import type { WeighingAppSettings } from '@/types/features/weighing';

const BASE = '/spa/api/weighing';

function authHeaders(): Record<string, string> {
  const token = store.getState().auth.accessToken;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function fetchAppSettings(): Promise<WeighingAppSettings> {
  return apiFetch<WeighingAppSettings>(`${BASE}/settings/app`, {
    method: 'GET',
    credentials: 'include',
    headers: authHeaders(),
  });
}

export async function saveAppSettings(
  payload: WeighingAppSettings,
): Promise<WeighingAppSettings> {
  return apiFetch<WeighingAppSettings>(`${BASE}/settings/app`, {
    method: 'PUT',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
    },
    body: JSON.stringify(payload),
  });
}
