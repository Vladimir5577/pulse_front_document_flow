import { apiFetch } from '@/lib/api';
import { store } from '@/redux/store';
import type { WeighingPermissions } from '@/types/features/weighing';

function authHeaders(): Record<string, string> {
  const token = store.getState().auth.accessToken;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** Права текущего пользователя весовой (isRoot + коды W001–W009). */
export async function fetchWeighingPermissions(): Promise<WeighingPermissions> {
  return apiFetch<WeighingPermissions>('/spa/api/weighing/permissions', {
    method: 'GET',
    credentials: 'include',
    headers: authHeaders(),
  });
}
