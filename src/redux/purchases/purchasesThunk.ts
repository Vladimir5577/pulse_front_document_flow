import { apiFetch } from '@/lib/api';
import type {
  PurchaseClassificationPayload,
  PurchaseComment,
  PurchaseDetail,
  PurchaseDirectorDecision,
  PurchaseFile,
  PurchaseFilters,
  PurchaseListApiResponse,
  PurchaseMyAccess,
  PurchaseRoutePreview,
  PurchaseSavePayload,
  PurchaseSettings,
  PurchaseSourcingPayload,
  PurchaseTransitionAction,
} from '@/types/features/purchases';

import type { AppDispatch, RootState } from '../store';
import {
  purchaseAccessFetch,
  purchaseAccessFetched,
  purchaseAccessFetchError,
  purchaseAction,
  purchaseActionDone,
  purchaseDeleted,
  purchaseDetailFetch,
  purchaseDetailFetched,
  purchaseDetailFetchError,
  purchaseListFetch,
  purchaseListFetched,
  purchaseListFetchError,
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

/**
 * Мои полномочия в модуле: по ним гейтятся экраны и вид списка.
 *
 * Читаем один раз на сессию стора: роли модуля меняет админ в справочнике, и
 * перезапрашивать их на каждом переходе между экранами закупок незачем.
 */
export const fetchPurchaseMyAccess = () =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseMyAccess | null> => {
    const state = getState().purchases;
    if (state.accessLoaded || state.accessLoading) {
      return state.access;
    }

    try {
      dispatch(purchaseAccessFetch());

      const responseData = await apiFetch<PurchaseMyAccess>('/spa/api/purchases/my-access', {
        method: 'GET',
        credentials: 'include',
        headers: { Authorization: `Bearer ${getState().auth.accessToken}` },
      });

      dispatch(purchaseAccessFetched(responseData));
      return responseData;
    } catch {
      dispatch(purchaseAccessFetchError());
      return null;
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
 * Поставщик и реальные цены — результат ресёрча отдела закупок.
 *
 * Отдельно от classifyPurchase: классификация правится всё время рассмотрения,
 * а цены только пока заявка стоит на шаге закупок — дальше их подписывают.
 */
export const updatePurchaseSourcing = (purchaseId: number, payload: PurchaseSourcingPayload) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseDetail> => {
    dispatch(purchaseAction());
    try {
      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<PurchaseDetail>(`/spa/api/purchases/${purchaseId}/sourcing`, {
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
    } finally {
      dispatch(purchaseActionDone());
    }
  };

/**
 * Решение по шагу маршрута: согласовать, вернуть автору или вернуть в закупки.
 *
 * Один набор кнопок на все роли — кто вправе решать, знает сам шаг, поэтому
 * отдельных «approve директора» и «confirm согласанта» больше нет.
 *
 * `return` — откат на шаг отдела закупок для тех, кто идёт после них: бракуют
 * пакет документов, а не заявку, и автору её отправлять незачем. У `reject` и
 * `return` комментарий обязателен, сервер иначе отдаст 400.
 */
export const decidePurchaseStep = (
  purchaseId: number,
  stepId: number,
  decision: 'approve' | 'reject' | 'return',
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


/**
 * Очередь разбора директора: заявки, ждущие его решения, в порядке показа.
 * Карточками целиком — модалка сразу рисует позиции и обоснование.
 */
export const fetchPurchaseDirectorQueue = () =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseDetail[]> => {
    const data = await apiFetch<{ items: PurchaseDetail[]; total: number }>(
      '/spa/api/purchases/director-queue',
      {
        method: 'GET',
        credentials: 'include',
        headers: { Authorization: `Bearer ${getState().auth.accessToken}` },
      },
    );

    return data.items;
  };

/** Решение директора из модалки разбора: правки состава и вердикт одним запросом. */
export const sendPurchaseDirectorDecision = (
  purchaseId: number,
  payload: PurchaseDirectorDecision,
) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseDetail> =>
    apiFetch<PurchaseDetail>(`/spa/api/purchases/${purchaseId}/director-decision`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${getState().auth.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
