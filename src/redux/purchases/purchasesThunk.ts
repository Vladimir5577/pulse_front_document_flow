import { apiFetch } from '@/lib/api';
import type {
  PurchaseClassificationPayload,
  PurchaseComment,
  PurchaseDetail,
  PurchaseFile,
  PurchaseFilters,
  PurchaseListApiResponse,
  PurchaseRoutePayload,
  PurchaseRoutePreview,
  PurchaseRouteTemplate,
  PurchaseSavePayload,
  PurchaseSettings,
  PurchaseTransitionAction,
} from '@/types/features/purchases';

import type { AppDispatch, RootState } from '../store';
import {
  purchaseAction,
  purchaseActionDone,
  purchaseDeleted,
  purchaseDetailFetch,
  purchaseDetailFetched,
  purchaseDetailFetchError,
  purchaseListFetch,
  purchaseListFetched,
  purchaseListFetchError,
  purchaseRouteTemplatesFetch,
  purchaseRouteTemplatesFetched,
  purchaseSave,
  purchaseSaved,
  purchaseSaveError,
} from './purchasesSlice';

import { DEFAULT_PURCHASE_PAGE_SIZE } from '@/features/Purchases/constants';

export interface FetchPurchaseListParams {
  page?: number;
  pageSize?: number;
  filters?: Partial<PurchaseFilters>;
}

const buildPurchaseListQuery = (page: number, pageSize: number, filters: PurchaseFilters): string => {
  const query = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });

  if (filters.search.trim()) {
    query.set('search', filters.search.trim());
  }
  if (filters.statuses.length > 0) {
    query.set('statuses', filters.statuses.join(','));
  } else if (filters.status) {
    query.set('status', filters.status);
  }
  if (filters.minAmount !== null && filters.minAmount > 0) {
    query.set('min_amount', String(filters.minAmount));
  }
  if (filters.asApprover) {
    query.set('as_approver', '1');
  }

  return query.toString();
};

export const fetchPurchaseList = (params: FetchPurchaseListParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(purchaseListFetch());

      const state = getState().purchases;
      const page = params.page ?? state.page ?? 1;
      const pageSize = params.pageSize ?? state.pageSize ?? DEFAULT_PURCHASE_PAGE_SIZE;
      const filters = { ...state.filters, ...params.filters };
      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<PurchaseListApiResponse>(
        `/spa/api/purchases?${buildPurchaseListQuery(page, pageSize, filters)}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(purchaseListFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      dispatch(purchaseListFetchError(e instanceof Error ? e.message : 'An unknown error occurred'));
      throw e;
    }
  };

/** Настройки модуля: читают все, меняют директор и админ. В стор не кладём — нужны только диалогу. */
export const fetchPurchaseSettings = () =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseSettings> => {
    const accessToken = getState().auth.accessToken;

    return apiFetch<PurchaseSettings>('/spa/api/purchases/settings', {
      method: 'GET',
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  };

/**
 * Частичное обновление: у каждой настройки свой владелец, и шлём только то,
 * что этому человеку разрешено менять. Иначе сервер ответит 403 на чужой ключ
 * и сохранение упадёт целиком.
 */
export const updatePurchaseSettings = (payload: Partial<PurchaseSettings>) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseSettings> => {
    const accessToken = getState().auth.accessToken;

    return apiFetch<PurchaseSettings>('/spa/api/purchases/settings', {
      method: 'PUT',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  };

export const fetchPurchaseDetail = (purchaseId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseDetail> => {
    try {
      dispatch(purchaseDetailFetch());

      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<PurchaseDetail>(`/spa/api/purchases/${purchaseId}`, {
        method: 'GET',
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      dispatch(purchaseDetailFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      dispatch(purchaseDetailFetchError(e instanceof Error ? e.message : 'An unknown error occurred'));
      throw e;
    }
  };

export const createPurchase = (payload: PurchaseSavePayload) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseDetail> => {
    dispatch(purchaseSave());
    try {
      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<PurchaseDetail>('/spa/api/purchases', {
        method: 'POST',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      dispatch(purchaseSaved(responseData));
      return responseData;
    } catch (e: unknown) {
      dispatch(purchaseSaveError(e instanceof Error ? e.message : 'An unknown error occurred'));
      throw e;
    }
  };

export const updatePurchase = (purchaseId: number, payload: PurchaseSavePayload) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseDetail> => {
    dispatch(purchaseSave());
    try {
      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<PurchaseDetail>(`/spa/api/purchases/${purchaseId}`, {
        method: 'PUT',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      dispatch(purchaseSaved(responseData));
      dispatch(purchaseDetailFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      dispatch(purchaseSaveError(e instanceof Error ? e.message : 'An unknown error occurred'));
      throw e;
    }
  };

export const deletePurchase = (purchaseId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;
    await apiFetch<undefined>(`/spa/api/purchases/${purchaseId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    dispatch(purchaseDeleted(purchaseId));
  };

/**
 * Переход статуса: POST /spa/api/purchases/{id}/{action}.
 * В ответ приходит обновлённая карточка — кладём её в detail и список.
 */
export const transitionPurchase = (
  purchaseId: number,
  action: PurchaseTransitionAction,
  body?: Record<string, unknown>,
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseDetail> => {
    dispatch(purchaseAction());
    try {
      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<PurchaseDetail>(`/spa/api/purchases/${purchaseId}/${action}`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body ?? {}),
      });

      dispatch(purchaseDetailFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      throw e;
    } finally {
      dispatch(purchaseActionDone());
    }
  };

export const addPurchaseComment = (purchaseId: number, text: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseComment> => {
    const accessToken = getState().auth.accessToken;
    const responseData = await apiFetch<PurchaseComment>(`/spa/api/purchases/${purchaseId}/comments`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text }),
    });

    // Комментарий примешивается к карточке повторной загрузкой
    await dispatch(fetchPurchaseDetail(purchaseId));
    return responseData;
  };

/** Категория/закон/способ — правит отдел закупок на этапе рассмотрения. */
export const classifyPurchase = (purchaseId: number, payload: PurchaseClassificationPayload) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseDetail> => {
    const accessToken = getState().auth.accessToken;
    const responseData = await apiFetch<PurchaseDetail>(`/spa/api/purchases/${purchaseId}/classification`, {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    dispatch(purchaseDetailFetched(responseData));
    return responseData;
  };

/**
 * Решение по шагу маршрута: согласовать или вернуть автору.
 *
 * Одна пара кнопок на все роли — кто вправе решать, знает сам шаг, поэтому
 * отдельных «approve директора» и «confirm согласанта» больше нет.
 * У reject комментарий обязателен, сервер иначе отдаст 400.
 */
export const decidePurchaseStep = (
  purchaseId: number,
  stepId: number,
  decision: 'approve' | 'reject',
  comment?: string,
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseDetail> => {
    dispatch(purchaseAction());
    try {
      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<PurchaseDetail>(
        `/spa/api/purchases/${purchaseId}/steps/${stepId}/${decision}`,
        {
          method: 'POST',
          credentials: 'include',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(comment ? { comment } : {}),
        },
      );

      dispatch(purchaseDetailFetched(responseData));
      return responseData;
    } finally {
      dispatch(purchaseActionDone());
    }
  };

/**
 * Снять свою подпись — персональный откат для директора.
 *
 * Сбрасывает его шаг и всё, что успело подписаться после, и возвращает
 * указатель на его позицию. Обычная подпись необратима; это исключение
 * существует потому, что директор на своей позиции один и «окна на
 * передумать» у него нет вовсе.
 */
export const revokePurchaseStep = (purchaseId: number, stepId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseDetail> => {
    dispatch(purchaseAction());
    try {
      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<PurchaseDetail>(
        `/spa/api/purchases/${purchaseId}/steps/${stepId}/revoke`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
          body: '{}',
        },
      );

      dispatch(purchaseDetailFetched(responseData));
      return responseData;
    } finally {
      dispatch(purchaseActionDone());
    }
  };

/**
 * Правка маршрута отделом закупок: либо переключение на другой шаблон
 * (`templateId`), либо присланный целиком список шагов (`steps`).
 * Доступно, только пока указатель на их первом шаге, дальше сервер отдаст 409.
 */
export const updatePurchaseRoute = (purchaseId: number, payload: PurchaseRoutePayload) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseDetail> => {
    dispatch(purchaseAction());
    try {
      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<PurchaseDetail>(`/spa/api/purchases/${purchaseId}/route`, {
        method: 'PUT',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      dispatch(purchaseDetailFetched(responseData));
      return responseData;
    } finally {
      dispatch(purchaseActionDone());
    }
  };

/** Справочник шаблонов: нужен переключателю маршрута и странице настроек. */
export const fetchPurchaseRouteTemplates = () =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseRouteTemplate[]> => {
    dispatch(purchaseRouteTemplatesFetch());
    const accessToken = getState().auth.accessToken;
    const responseData = await apiFetch<{ items: PurchaseRouteTemplate[] }>(
      '/spa/api/purchase-route-templates',
      {
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );

    dispatch(purchaseRouteTemplatesFetched(responseData.items));
    return responseData.items;
  };

/**
 * Превью маршрута для формы создания. Считает бэк тем же строителем, что и
 * подача: локально по двум настройкам это не вычислить — в шаблон «Быстрая»
 * могут положить кого-то ещё, и подсказка окажется неполной правдой.
 */
export const fetchPurchaseRoutePreview = (kind: 'FAST' | 'STANDARD', amount: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseRoutePreview> => {
    const accessToken = getState().auth.accessToken;

    return apiFetch<PurchaseRoutePreview>(
      `/spa/api/purchases/route-preview?kind=${kind}&amount=${encodeURIComponent(String(amount))}`,
      {
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
  };

/** CRUD шаблонов — страница справочника у отдела закупок и директора. */
export const savePurchaseRouteTemplate = (
  template: Omit<PurchaseRouteTemplate, 'id' | 'steps'> & {
    id?: number;
    steps: Array<{
      position: number;
      kind: string;
      role?: string;
      userId?: number;
      title?: string | null;
      requiresFileType?: string | null;
    }>;
  },
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseRouteTemplate> => {
    const accessToken = getState().auth.accessToken;
    const { id, ...body } = template;
    const responseData = await apiFetch<PurchaseRouteTemplate>(
      id ? `/spa/api/purchase-route-templates/${id}` : '/spa/api/purchase-route-templates',
      {
        method: id ? 'PUT' : 'POST',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      },
    );

    await dispatch(fetchPurchaseRouteTemplates());
    return responseData;
  };

export const deletePurchaseRouteTemplate = (templateId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;
    await apiFetch<undefined>(`/spa/api/purchase-route-templates/${templateId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    await dispatch(fetchPurchaseRouteTemplates());
  };

export const uploadPurchaseFile = (purchaseId: number, file: File, type?: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseFile> => {
    const accessToken = getState().auth.accessToken;
    const formData = new FormData();
    formData.append('file', file);
    if (type) {
      formData.append('type', type);
    }

    const responseData = await apiFetch<PurchaseFile>(`/spa/api/purchases/${purchaseId}/files`, {
      method: 'POST',
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: formData,
    });

    await dispatch(fetchPurchaseDetail(purchaseId));
    return responseData;
  };

export const deletePurchaseFile = (purchaseId: number, fileId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;
    await apiFetch<undefined>(`/spa/api/purchases/${purchaseId}/files/${fileId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    await dispatch(fetchPurchaseDetail(purchaseId));
  };

