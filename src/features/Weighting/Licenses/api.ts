import { apiFetch } from '@/lib/api';
import { store } from '@/redux/store';
import type {
  WeighingLicense,
  WeighingLicensePayload,
} from '@/types/features/weighing';

const BASE = '/spa/api/weighing';

function authHeaders(): Record<string, string> {
  const token = store.getState().auth.accessToken;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function fetchLicenses(): Promise<WeighingLicense[]> {
  const response = await apiFetch<{ items: WeighingLicense[] }>(`${BASE}/licenses`, {
    method: 'GET',
    credentials: 'include',
    headers: authHeaders(),
  });
  return response.items;
}

export async function createLicense(payload: WeighingLicensePayload): Promise<WeighingLicense[]> {
  const response = await apiFetch<{ items: WeighingLicense[] }>(`${BASE}/licenses`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
    },
    body: JSON.stringify(payload),
  });
  return response.items;
}

export async function updateLicense(
  id: number,
  payload: WeighingLicensePayload,
): Promise<WeighingLicense[]> {
  const response = await apiFetch<{ items: WeighingLicense[] }>(`${BASE}/licenses/${id}`, {
    method: 'PUT',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
    },
    body: JSON.stringify(payload),
  });
  return response.items;
}

export async function deleteLicense(id: number): Promise<WeighingLicense[]> {
  const response = await apiFetch<{ items: WeighingLicense[] }>(`${BASE}/licenses/${id}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: authHeaders(),
  });
  return response.items;
}
