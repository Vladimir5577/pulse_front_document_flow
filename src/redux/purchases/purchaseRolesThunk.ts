import { apiFetch } from '@/lib/api';
import type { PurchaseRolesApiResponse } from '@/types/features/purchases';

import type { AppDispatch, RootState } from '../store';

/**
 * Роли модуля и расшифровка их полномочий. Только чтение: состав ролей задан
 * enum на бэке, админ раздаёт их людям на экране участников.
 *
 * В сторе не держим — нужен одному админскому экрану. Мои собственные
 * полномочия другое дело: они лежат в purchases.access и гейтят все экраны.
 */
export const fetchPurchaseRoles = () =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseRolesApiResponse> =>
    apiFetch<PurchaseRolesApiResponse>('/spa/api/purchase/purchase-roles', {
      method: 'GET',
      credentials: 'include',
      headers: { Authorization: `Bearer ${getState().auth.accessToken}` },
    });
