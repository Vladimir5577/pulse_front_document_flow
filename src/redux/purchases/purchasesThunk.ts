import { apiFetch } from '@/lib/api';
import type {
  PurchaseClassificationPayload,
  PurchaseComment,
  PurchaseDetail,
  PurchaseFile,
  PurchaseFileEditorOpen,
  PurchaseFilters,
  PurchaseListApiResponse,
  PurchaseMyAccess,
  PurchaseRequestKind,
  PurchaseRoutePreview,
  PurchaseSavePayload,
  PurchaseSourcingPayload,
  PurchaseTransitionAction,
  PurchaseTriagePayload,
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

/** Полный снос любой заявки. Сервер пускает только ROLE_ADMIN. */
export const purgePurchase = (purchaseId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;
    await apiFetch<undefined>(`/spa/api/purchases/${purchaseId}/purge`, {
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
 * а цены только пока заявка стоит на этапе закупок — дальше их подписывают.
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
 * Решение по задаче этапа: согласовать, вернуть автору или вернуть в закупки.
 *
 * Один набор кнопок на все роли — кто вправе решать, знает сама задача, поэтому
 * отдельных «approve директора» и «confirm согласанта» больше нет. Оплата и
 * закрытие идут той же ручкой: они стали задачами маршрута.
 *
 * `return` — откат на этап ресёрча для тех, кто идёт после закупок: бракуют
 * пакет документов, а не заявку, и автору её отправлять незачем. У `reject` и
 * `return` комментарий обязателен, сервер иначе отдаст 400.
 */
export const decidePurchaseTask = (
  purchaseId: number,
  taskId: number,
  decision: 'approve' | 'reject' | 'return',
  comment?: string,
  items?: Array<{ id: number; included: boolean; quantity?: string; estimatedPrice?: string }>,
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseDetail> => {
    dispatch(purchaseAction());
    try {
      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<PurchaseDetail>(
        `/spa/api/purchases/${purchaseId}/tasks/${taskId}/${decision}`,
        {
          method: 'POST',
          credentials: 'include',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            ...(comment ? { comment } : {}),
            ...(items ? { items } : {}),
          }),
        },
      );

      dispatch(purchaseDetailFetched(responseData));
      return responseData;
    } finally {
      dispatch(purchaseActionDone());
    }
  };

/**
 * Снять свою подпись.
 *
 * Сбрасывает задачу и всё, что успело подписаться после, и возвращает указатель
 * на её этап. Снять можно только собственную подпись и только пока заявка не
 * ушла в исполнение — чью именно, проверяет сервер.
 */
export const revokePurchaseTask = (purchaseId: number, taskId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseDetail> => {
    dispatch(purchaseAction());
    try {
      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<PurchaseDetail>(
        `/spa/api/purchases/${purchaseId}/tasks/${taskId}/revoke`,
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
 * Сменить маршрут заявки на разборе.
 *
 * Заявку это не двигает: разбирающий остаётся на разборе нового маршрута и
 * отправляет её дальше обычной кнопкой. Годные варианты приходят в
 * actions.routeOptions.
 */
export const changePurchaseRoute = (purchaseId: number, templateId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseDetail> => {
    dispatch(purchaseAction());
    try {
      const responseData = await apiFetch<PurchaseDetail>(`/spa/api/purchases/${purchaseId}/route`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${getState().auth.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ templateId }),
      });

      dispatch(purchaseDetailFetched(responseData));
      return responseData;
    } finally {
      dispatch(purchaseActionDone());
    }
  };



/**
 * Превью маршрута для формы создания: этапы маршрута по умолчанию для этого вида
 * заявки. Считает бэк тем же резолвером и строителем, что и реальная подача, —
 * правило «какой маршрут по умолчанию» живёт в одном месте.
 */
export const fetchPurchaseRoutePreview = (kind: PurchaseRequestKind) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseRoutePreview> =>
    apiFetch<PurchaseRoutePreview>(`/spa/api/purchases/route-preview?kind=${kind}`, {
      credentials: 'include',
      headers: { Authorization: `Bearer ${getState().auth.accessToken}` },
    });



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

export const renamePurchaseFile = (purchaseId: number, fileId: number, originalName: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseFile> => {
    const accessToken = getState().auth.accessToken;
    const responseData = await apiFetch<PurchaseFile>(`/spa/api/purchases/${purchaseId}/files/${fileId}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ originalName }),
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

const purchaseFileEditorPath = (purchaseId: number, fileId: number) =>
  `/spa/api/purchases/${purchaseId}/files/${fileId}/editor`;

export const openPurchaseFileEditor = (purchaseId: number, fileId: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseFileEditorOpen> =>
    apiFetch<PurchaseFileEditorOpen>(purchaseFileEditorPath(purchaseId, fileId), {
      method: 'POST',
      credentials: 'include',
      headers: { Authorization: `Bearer ${getState().auth.accessToken}` },
    });

export const fetchPurchaseFileEditorStatus = (purchaseId: number, fileId: number, saveId: string) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<{ saveAck: boolean }> =>
    apiFetch<{ saveAck: boolean }>(
      `${purchaseFileEditorPath(purchaseId, fileId)}?saveId=${encodeURIComponent(saveId)}`,
      {
        credentials: 'include',
        headers: { Authorization: `Bearer ${getState().auth.accessToken}` },
      },
    );

export const discardPurchaseFileEditor = (
  purchaseId: number,
  fileId: number,
  session: Pick<PurchaseFileEditorOpen, 'token' | 'mode' | 'document'>,
) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    await apiFetch<undefined>(`${purchaseFileEditorPath(purchaseId, fileId)}/discard`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${getState().auth.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ key: session.document.key, mode: session.mode, token: session.token }),
    });
  };

export const savePurchaseFileEditor = (
  purchaseId: number,
  fileId: number,
  session: Pick<PurchaseFileEditorOpen, 'token' | 'mode' | 'document'>,
) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<{ saveId: string; saveAck: boolean }> =>
    apiFetch<{ saveId: string; saveAck: boolean }>(`${purchaseFileEditorPath(purchaseId, fileId)}/save`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${getState().auth.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ key: session.document.key, mode: session.mode, token: session.token }),
    });


/**
 * Inbox: заявки, ждущие моего решения, в порядке показа.
 * Карточками целиком — модалка сразу рисует позиции и обоснование.
 */
export const fetchPurchaseDecisionRequired = () =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseDetail[]> => {
    const data = await apiFetch<{ items: PurchaseDetail[]; total: number }>(
      '/spa/api/purchases/decision-required',
      {
        method: 'GET',
        credentials: 'include',
        headers: { Authorization: `Bearer ${getState().auth.accessToken}` },
      },
    );

    return data.items;
  };

/**
 * Разбор заявки: правки состава, назначение согласантов и вердикт одним запросом.
 *
 * Одной ручкой намеренно: правки состава без вердикта — это половина решения,
 * и заявка зависала бы между «отредактировано» и «отправлено».
 */
export const sendPurchaseTriage = (purchaseId: number, payload: PurchaseTriagePayload) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseDetail> =>
    apiFetch<PurchaseDetail>(`/spa/api/purchases/${purchaseId}/triage`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${getState().auth.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
