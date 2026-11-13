import { apiFetch } from '@/lib/api';
import { store } from '@/redux/store';
import type { WeighingCamera, WeighingCameraPayload } from '@/types/features/weighing';

const BASE = '/spa/api/weighing';

function authHeaders(): Record<string, string> {
  const token = store.getState().auth.accessToken;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function fetchCameras(): Promise<WeighingCamera[]> {
  const response = await apiFetch<{ items: WeighingCamera[] }>(`${BASE}/cameras`, {
    method: 'GET',
    credentials: 'include',
    headers: authHeaders(),
  });
  return response.items;
}

export async function saveCamera(
  id: number,
  payload: WeighingCameraPayload,
): Promise<WeighingCamera[]> {
  const response = await apiFetch<{ items: WeighingCamera[] }>(`${BASE}/cameras/${id}`, {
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
