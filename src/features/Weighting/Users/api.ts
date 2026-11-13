import { apiFetch } from '@/lib/api';
import { store } from '@/redux/store';
import type {
  WeighingUsersResponse,
  WeighingWeightRoom,
} from '@/types/features/weighing';

const BASE = '/spa/api/weighing';

function authHeaders(): Record<string, string> {
  const token = store.getState().auth.accessToken;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function fetchUsers(params: {
  search?: string;
  groupId?: string;
  page?: number;
  pageSize?: number;
}): Promise<WeighingUsersResponse> {
  const query = new URLSearchParams({
    page: String(params.page ?? 1),
    pageSize: String(params.pageSize ?? 50),
  });
  if (params.search?.trim()) {
    query.set('search', params.search.trim());
  }
  if (params.groupId && params.groupId !== '0') {
    query.set('groupId', params.groupId);
  }

  return apiFetch<WeighingUsersResponse>(`${BASE}/users?${query.toString()}`, {
    method: 'GET',
    credentials: 'include',
    headers: authHeaders(),
  });
}

export async function fetchWeightRooms(): Promise<WeighingWeightRoom[]> {
  const response = await apiFetch<{ items: WeighingWeightRoom[] }>(`${BASE}/weight-rooms`, {
    method: 'GET',
    credentials: 'include',
    headers: authHeaders(),
  });
  return response.items;
}

export async function updateUser(
  userId: number,
  payload: { groupId?: number; deleted?: boolean },
): Promise<void> {
  await apiFetch<null>(`${BASE}/users/${userId}`, {
    method: 'PUT',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
    },
    body: JSON.stringify(payload),
  });
}

export async function setUserWeightRoom(userId: number, weightRoomId: number): Promise<void> {
  await apiFetch<null>(`${BASE}/users/${userId}/weight-room`, {
    method: 'PUT',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
    },
    body: JSON.stringify({ weightRoomId }),
  });
}
