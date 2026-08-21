import { apiFetch } from '@/lib/api';
import type {
  PurchaseRequestKind,
  PurchaseRoutePreviewStage,
  PurchaseRouteSavePayload,
  PurchaseRouteTemplate,
  PurchaseRoutesApiResponse,
} from '@/types/features/purchases';

import type { AppDispatch, RootState } from '../store';

const BASE = '/spa/api/purchase-routes';

const authHeaders = (getState: () => RootState, json = false): Record<string, string> => ({
  Authorization: `Bearer ${getState().auth.accessToken}`,
  ...(json ? { 'Content-Type': 'application/json' } : {}),
});

/**
 * Заготовки маршрутов, дефолты по видам заявок и справочники к ним. В сторе не
 * держим: регламент нужен одному админскому экрану, а превью маршрута в форме
 * создания считает бэк сам.
 */
export const fetchPurchaseRoutes = () =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseRoutesApiResponse> =>
    apiFetch<PurchaseRoutesApiResponse>(BASE, {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders(getState),
    });

/** Новая заготовка. */
export const createPurchaseRoute = (payload: PurchaseRouteSavePayload) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseRouteTemplate> => {
    const data = await apiFetch<{ item: PurchaseRouteTemplate }>(BASE, {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders(getState, true),
      body: JSON.stringify(payload),
    });

    return data.item;
  };

/**
 * Заменить заготовку целиком.
 *
 * Целиком, а не по этапу: порядок этапов и состав задач — свойства всего
 * маршрута, и «подвинь один этап» разъезжался бы с тем, что видит админ.
 *
 * В payload обязательно едет version, которую отдал сервер при загрузке: без неё
 * правку не примут, а с устаревшей ответят PURCHASE_CONCURRENT_UPDATE.
 */
export const savePurchaseRoute = (id: number, payload: PurchaseRouteSavePayload) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseRouteTemplate> => {
    const data = await apiFetch<{ item: PurchaseRouteTemplate }>(`${BASE}/${id}`, {
      method: 'PUT',
      credentials: 'include',
      headers: authHeaders(getState, true),
      body: JSON.stringify(payload),
    });

    return data.item;
  };

/**
 * Копия заготовки под новым кодом и именем.
 *
 * Маршруты отличаются на один-два этапа, и собирать похожий с нуля значит
 * перещёлкивать десяток задач ради одной.
 */
export const clonePurchaseRoute = (id: number, code: string, name: string) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseRouteTemplate> => {
    const data = await apiFetch<{ item: PurchaseRouteTemplate }>(`${BASE}/${id}/clone`, {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders(getState, true),
      body: JSON.stringify({ code, name }),
    });

    return data.item;
  };

/**
 * Включить или выключить заготовку.
 *
 * Удаления нет намеренно: на заготовку ссылаются прошедшие заявки, и вопрос
 * «по какому регламенту это согласовали» должен иметь ответ.
 */
export const setPurchaseRouteActive = (id: number, isActive: boolean) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseRouteTemplate> => {
    const data = await apiFetch<{ item: PurchaseRouteTemplate }>(`${BASE}/${id}/active`, {
      method: 'PATCH',
      credentials: 'include',
      headers: authHeaders(getState, true),
      body: JSON.stringify({ isActive }),
    });

    return data.item;
  };

/**
 * Назначить заготовку маршрутом по умолчанию для вида заявки.
 *
 * Касается только будущих подач: у заявки в пути свой снимок маршрута.
 */
export const setPurchaseRouteDefault = (kind: PurchaseRequestKind, templateId: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseRouteTemplate> => {
    const data = await apiFetch<{ item: PurchaseRouteTemplate }>(`${BASE}/defaults`, {
      method: 'PUT',
      credentials: 'include',
      headers: authHeaders(getState, true),
      body: JSON.stringify({ kind, templateId }),
    });

    return data.item;
  };

/** Превью заготовки: какие этапы получатся. Считает бэк тем же строителем. */
export const fetchPurchaseRoutePreviewById = (id: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseRoutePreviewStage[]> => {
    const data = await apiFetch<{ stages: PurchaseRoutePreviewStage[] }>(`${BASE}/${id}/preview`, {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders(getState),
    });

    return data.stages;
  };
