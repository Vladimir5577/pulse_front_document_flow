import { apiFetch } from '@/lib/api';
import type {
  PurchaseRequestKind,
  PurchaseRoute,
  PurchaseRouteStepPayload,
  PurchaseRoutesApiResponse,
} from '@/types/features/purchases';

import type { AppDispatch, RootState } from '../store';

const BASE = '/spa/api/purchase-routes';

const authHeaders = (getState: () => RootState, json = false): Record<string, string> => ({
  Authorization: `Bearer ${getState().auth.accessToken}`,
  ...(json ? { 'Content-Type': 'application/json' } : {}),
});

/**
 * Заготовки маршрутов и справочники к ним. В сторе не держим: регламент нужен
 * одному админскому экрану, а превью маршрута в форме создания считает бэк сам.
 */
export const fetchPurchaseRoutes = () =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseRoutesApiResponse> =>
    apiFetch<PurchaseRoutesApiResponse>(BASE, {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders(getState),
    });

/**
 * Заменить маршрут целиком.
 *
 * Целиком, а не пошагово: порядок и параллельность — свойства всего списка, и
 * «подвинь один шаг» разъезжался бы с тем, что видит админ на экране.
 */
export const savePurchaseRoute = (kind: PurchaseRequestKind, steps: PurchaseRouteStepPayload[]) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseRoute> => {
    const data = await apiFetch<{ item: PurchaseRoute }>(`${BASE}/${kind}`, {
      method: 'PUT',
      credentials: 'include',
      headers: authHeaders(getState, true),
      body: JSON.stringify({ steps }),
    });

    return data.item;
  };
