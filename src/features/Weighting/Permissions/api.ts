import { apiFetch } from '@/lib/api';
import { store } from '@/redux/store';
import type { WeighingRBACResponse } from '@/types/features/weighing';

const BASE = '/spa/api/weighing';

function authHeaders(): Record<string, string> {
  const token = store.getState().auth.accessToken;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function fetchRBAC(): Promise<WeighingRBACResponse> {
  return apiFetch<WeighingRBACResponse>(`${BASE}/rbac`, {
    method: 'GET',
    credentials: 'include',
    headers: authHeaders(),
  });
}

export async function saveGroupPermissions(
  groupId: number,
  permissions: string[],
): Promise<WeighingRBACResponse> {
  return apiFetch<WeighingRBACResponse>(`${BASE}/rbac/groups/${groupId}`, {
    method: 'PUT',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
    },
    body: JSON.stringify({ permissions }),
  });
}
