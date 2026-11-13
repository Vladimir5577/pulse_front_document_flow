import { apiFetch } from '@/lib/api';
import { store } from '@/redux/store';
import type { WeighingStation } from '@/types/features/weighing';

const BASE = '/spa/api/weighing';

function authHeaders(): Record<string, string> {
  const token = store.getState().auth.accessToken;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function fetchStations(): Promise<WeighingStation[]> {
  const response = await apiFetch<{ items: WeighingStation[] }>(`${BASE}/stations`, {
    method: 'GET',
    credentials: 'include',
    headers: authHeaders(),
  });
  return response.items;
}

export async function saveStation(
  id: number,
  payload: Omit<WeighingStation, 'terminalId' | 'weightRoomId' | 'weightRoomName' | 'updatedAt'>,
): Promise<WeighingStation[]> {
  const response = await apiFetch<{ items: WeighingStation[] }>(`${BASE}/stations/${id}`, {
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
