import { apiFetch } from '@/lib/api';
import type { PurchaseApprover } from '@/types/features/purchases';

import type { AppDispatch, RootState } from '../store';

const BASE = '/spa/api/purchase/purchase-approvers';

const authHeaders = (getState: () => RootState, json = false): Record<string, string> => ({
  Authorization: `Bearer ${getState().auth.accessToken}`,
  ...(json ? { 'Content-Type': 'application/json' } : {}),
});

/**
 * Справочник согласантов целиком.
 *
 * В сторе не держим: список нужен на двух экранах и живёт там в локальном
 * состоянии. Десяток строк — не та величина, ради которой заводят слайс.
 */
export const fetchPurchaseApprovers = () =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseApprover[]> => {
    const data = await apiFetch<{ items: PurchaseApprover[] }>(BASE, {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders(getState),
    });

    return data.items;
  };

export const addPurchaseApprover = (userId: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseApprover[]> => {
    const data = await apiFetch<{ items: PurchaseApprover[] }>(BASE, {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders(getState, true),
      body: JSON.stringify({ userId }),
    });

    return data.items;
  };

export const removePurchaseApprover = (approverId: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseApprover[]> => {
    const data = await apiFetch<{ items: PurchaseApprover[] }>(`${BASE}/${approverId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(getState),
    });

    return data.items;
  };

/**
 * Функции участника целиком, как и порядок: галочки в диалоге правят пачкой,
 * и «добавь одну / убери одну» дало бы то же состояние в три запроса.
 */
export const setPurchaseApproverRoles = (approverId: number, roleCodes: string[]) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseApprover[]> => {
    const data = await apiFetch<{ items: PurchaseApprover[] }>(`${BASE}/${approverId}/roles`, {
      method: 'PUT',
      credentials: 'include',
      headers: authHeaders(getState, true),
      body: JSON.stringify({ roleCodes }),
    });

    return data.items;
  };

/**
 * Порядок задаётся списком целиком, а не сдвигом на единицу: так одно
 * перетаскивание — один запрос, и список не разъедется, если запрос упадёт.
 */
export const reorderPurchaseApprovers = (ids: number[]) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseApprover[]> => {
    const data = await apiFetch<{ items: PurchaseApprover[] }>(`${BASE}/order`, {
      method: 'PUT',
      credentials: 'include',
      headers: authHeaders(getState, true),
      body: JSON.stringify({ ids }),
    });

    return data.items;
  };
