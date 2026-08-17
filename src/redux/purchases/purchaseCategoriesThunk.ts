import { apiFetch } from '@/lib/api';
import type { PurchaseCategory } from '@/types/features/purchases';

import type { AppDispatch, RootState } from '../store';
import {
  purchaseCategoriesFetch,
  purchaseCategoriesFetched,
  purchaseCategoriesFetchError,
  purchaseCategoryDeleted,
  purchaseCategoryUpserted,
} from './purchasesSlice';

const BASE = '/spa/api/purchase-categories';

const authHeaders = (getState: () => RootState, json = false): Record<string, string> => ({
  Authorization: `Bearer ${getState().auth.accessToken}`,
  ...(json ? { 'Content-Type': 'application/json' } : {}),
});

export const fetchPurchaseCategories = () =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseCategory[]> => {
    try {
      dispatch(purchaseCategoriesFetch());
      const data = await apiFetch<{ items: PurchaseCategory[] }>(BASE, {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(getState),
      });
      dispatch(purchaseCategoriesFetched(data.items));
      return data.items;
    } catch (e: unknown) {
      dispatch(purchaseCategoriesFetchError(e instanceof Error ? e.message : 'Не удалось загрузить категории'));
      throw e;
    }
  };

export const createPurchaseCategory = (name: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseCategory> => {
    const category = await apiFetch<PurchaseCategory>(BASE, {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders(getState, true),
      body: JSON.stringify({ name }),
    });
    dispatch(purchaseCategoryUpserted(category));
    return category;
  };

export const renamePurchaseCategory = (categoryId: number, name: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseCategory> => {
    const category = await apiFetch<PurchaseCategory>(`${BASE}/${categoryId}`, {
      method: 'PUT',
      credentials: 'include',
      headers: authHeaders(getState, true),
      body: JSON.stringify({ name }),
    });
    dispatch(purchaseCategoryUpserted(category));
    return category;
  };

export const deletePurchaseCategory = (categoryId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    await apiFetch<undefined>(`${BASE}/${categoryId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(getState),
    });
    dispatch(purchaseCategoryDeleted(categoryId));
  };

export const setPurchaseCategoryResponsible = (categoryId: number, userId: number | null) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseCategory> => {
    const category = await apiFetch<PurchaseCategory>(`${BASE}/${categoryId}/responsible`, {
      method: 'PUT',
      credentials: 'include',
      headers: authHeaders(getState, true),
      body: JSON.stringify({ userId }),
    });
    dispatch(purchaseCategoryUpserted(category));
    return category;
  };

export const createPurchaseCategoryItem = (categoryId: number, name: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseCategory> => {
    const category = await apiFetch<PurchaseCategory>(`${BASE}/${categoryId}/items`, {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders(getState, true),
      body: JSON.stringify({ name }),
    });
    dispatch(purchaseCategoryUpserted(category));
    return category;
  };

export const renamePurchaseCategoryItem = (categoryId: number, itemId: number, name: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseCategory> => {
    const category = await apiFetch<PurchaseCategory>(`${BASE}/${categoryId}/items/${itemId}`, {
      method: 'PUT',
      credentials: 'include',
      headers: authHeaders(getState, true),
      body: JSON.stringify({ name }),
    });
    dispatch(purchaseCategoryUpserted(category));
    return category;
  };

export const deletePurchaseCategoryItem = (categoryId: number, itemId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseCategory> => {
    const category = await apiFetch<PurchaseCategory>(`${BASE}/${categoryId}/items/${itemId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(getState),
    });
    dispatch(purchaseCategoryUpserted(category));
    return category;
  };

/** Вывести категорию из оборота или вернуть. Позиции гаснут вместе с ней сами. */
export const setPurchaseCategoryActive = (categoryId: number, active: boolean) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseCategory> => {
    const category = await apiFetch<PurchaseCategory>(`${BASE}/${categoryId}/active`, {
      method: 'PUT',
      credentials: 'include',
      headers: authHeaders(getState, true),
      body: JSON.stringify({ active }),
    });
    dispatch(purchaseCategoryUpserted(category));
    return category;
  };

export const setPurchaseCategoryItemActive = (categoryId: number, itemId: number, active: boolean) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseCategory> => {
    const category = await apiFetch<PurchaseCategory>(`${BASE}/${categoryId}/items/${itemId}/active`, {
      method: 'PUT',
      credentials: 'include',
      headers: authHeaders(getState, true),
      body: JSON.stringify({ active }),
    });
    dispatch(purchaseCategoryUpserted(category));
    return category;
  };

/**
 * Картинка категории: multipart, поле `image`. Повторная загрузка заменяет прежнюю.
 * Content-Type не ставим — его с boundary подставит браузер сам.
 */
export const uploadPurchaseCategoryImage = (categoryId: number, file: File) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseCategory> => {
    const body = new FormData();
    body.append('image', file);

    const category = await apiFetch<PurchaseCategory>(`${BASE}/${categoryId}/image`, {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders(getState),
      body,
    });
    dispatch(purchaseCategoryUpserted(category));
    return category;
  };

export const deletePurchaseCategoryImage = (categoryId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseCategory> => {
    const category = await apiFetch<PurchaseCategory>(`${BASE}/${categoryId}/image`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(getState),
    });
    dispatch(purchaseCategoryUpserted(category));
    return category;
  };

export const uploadPurchaseCategoryItemImage = (categoryId: number, itemId: number, file: File) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseCategory> => {
    const body = new FormData();
    body.append('image', file);

    const category = await apiFetch<PurchaseCategory>(`${BASE}/${categoryId}/items/${itemId}/image`, {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders(getState),
      body,
    });
    dispatch(purchaseCategoryUpserted(category));
    return category;
  };

export const deletePurchaseCategoryItemImage = (categoryId: number, itemId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseCategory> => {
    const category = await apiFetch<PurchaseCategory>(`${BASE}/${categoryId}/items/${itemId}/image`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(getState),
    });
    dispatch(purchaseCategoryUpserted(category));
    return category;
  };
