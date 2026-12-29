import { apiFetch } from '@/lib/api';
import type {
  PurchaseApprovedContract,
  PurchaseBindingsPayload,
  PurchaseClassificationPayload,
  PurchaseChoice,
  PurchaseComment,
  PurchaseDetail,
  PurchaseFile,
  PurchaseFileEditorOpen,
  PurchaseFilters,
  PurchaseHistoryEntry,
  PurchaseListApiResponse,
  PurchasePagedList,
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
  purchaseDecisionCountFetched,
  purchaseDecisionQueueFetch,
  purchaseDecisionQueueFetched,
  purchaseDecisionQueueFetchError,
  purchaseAction,
  purchaseActionDone,
  purchaseDeleted,
  purchaseDetailFetch,
  purchaseDetailFetched,
  purchaseDetailSynced,
  purchaseDetailFetchError,
  purchaseListFetch,
  purchaseListFetched,
  purchaseListFetchError,
  purchaseSave,
  purchaseSaved,
  purchaseSaveError,
} from './purchasesSlice';

import { DEFAULT_PURCHASE_PAGE_SIZE, PURCHASE_FEED_PAGE_SIZE } from '@/features/Purchases/constants';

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
  if (filters.overdue) {
    query.set('overdue', '1');
  }
  if (filters.progress) {
    query.set('progress', filters.progress);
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
        `/spa/api/purchase/purchases?${buildPurchaseListQuery(page, pageSize, filters)}`,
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

      const responseData = await apiFetch<PurchaseMyAccess>('/spa/api/purchase/purchases/my-access', {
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
      const responseData = await apiFetch<PurchaseDetail>(`/spa/api/purchase/purchases/${purchaseId}`, {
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
      const responseData = await apiFetch<PurchaseDetail>('/spa/api/purchase/purchases', {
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
      const responseData = await apiFetch<PurchaseDetail>(`/spa/api/purchase/purchases/${purchaseId}`, {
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
    await apiFetch<undefined>(`/spa/api/purchase/purchases/${purchaseId}`, {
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
    await apiFetch<undefined>(`/spa/api/purchase/purchases/${purchaseId}/purge`, {
      method: 'DELETE',
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    dispatch(purchaseDeleted(purchaseId));
  };

/**
 * Переход статуса: POST /spa/api/purchase/purchases/{id}/{action}.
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
      const responseData = await apiFetch<PurchaseDetail>(`/spa/api/purchase/purchases/${purchaseId}/${action}`, {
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
    const responseData = await apiFetch<PurchaseComment>(`/spa/api/purchase/purchases/${purchaseId}/comments`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text }),
    });

    return responseData;
  };

export const fetchPurchaseComments = (purchaseId: number, page: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchasePagedList<PurchaseComment>> => {
    const accessToken = getState().auth.accessToken;
    const query = new URLSearchParams({
      page: String(page),
      page_size: String(PURCHASE_FEED_PAGE_SIZE),
    });
    return apiFetch<PurchasePagedList<PurchaseComment>>(
      `/spa/api/purchase/purchases/${purchaseId}/comments?${query}`,
      {
        method: 'GET',
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
  };

export const fetchPurchaseHistory = (purchaseId: number, page: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchasePagedList<PurchaseHistoryEntry>> => {
    const accessToken = getState().auth.accessToken;
    const query = new URLSearchParams({
      page: String(page),
      page_size: String(PURCHASE_FEED_PAGE_SIZE),
    });
    return apiFetch<PurchasePagedList<PurchaseHistoryEntry>>(
      `/spa/api/purchase/purchases/${purchaseId}/history?${query}`,
      {
        method: 'GET',
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
  };

/** Строка ленты. Сервер пускает только ROLE_ADMIN. */
export const deletePurchaseActivity = (
  purchaseId: number,
  kind: 'comment' | 'history',
  entryId: number,
) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;
    const path = kind === 'comment' ? 'comments' : 'history';
    await apiFetch<undefined>(`/spa/api/purchase/purchases/${purchaseId}/${path}/${entryId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  };

/** Категория/закон/способ — правит отдел закупок на этапе рассмотрения. */
export const classifyPurchase = (purchaseId: number, payload: PurchaseClassificationPayload) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseDetail> => {
    const accessToken = getState().auth.accessToken;
    const responseData = await apiFetch<PurchaseDetail>(`/spa/api/purchase/purchases/${purchaseId}/classification`, {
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
      const responseData = await apiFetch<PurchaseDetail>(`/spa/api/purchase/purchases/${purchaseId}/sourcing`, {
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
  items?: Array<{ id: number; included: boolean; inStock?: boolean; quantity?: string; estimatedPrice?: string }>,
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseDetail> => {
    dispatch(purchaseAction());
    try {
      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<PurchaseDetail>(
        `/spa/api/purchase/purchases/${purchaseId}/tasks/${taskId}/${decision}`,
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
        `/spa/api/purchase/purchases/${purchaseId}/tasks/${taskId}/revoke`,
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
 * Превью маршрута для формы создания: этапы маршрута по умолчанию для этого вида
 * заявки. Считает бэк тем же резолвером и строителем, что и реальная подача, —
 * правило «какой маршрут по умолчанию» живёт в одном месте.
 */
export const fetchPurchaseRoutePreview = (kind: PurchaseRequestKind) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseRoutePreview> =>
    apiFetch<PurchaseRoutePreview>(`/spa/api/purchase/purchases/route-preview?kind=${kind}`, {
      credentials: 'include',
      headers: { Authorization: `Bearer ${getState().auth.accessToken}` },
    });



export const uploadPurchaseFile = (
  purchaseId: number,
  file: File,
  type?: string,
  refresh = fetchPurchaseDetail,
  contractFileId?: number,
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseFile> => {
    const accessToken = getState().auth.accessToken;
    const formData = new FormData();
    formData.append('file', file);
    if (type) {
      formData.append('type', type);
    }
    if (contractFileId != null) {
      formData.append('contractFileId', String(contractFileId));
    }

    const responseData = await apiFetch<PurchaseFile>(`/spa/api/purchase/purchases/${purchaseId}/files`, {
      method: 'POST',
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: formData,
    });

    await dispatch(refresh(purchaseId));
    return responseData;
  };

/** Ссылка на договор справочника. Рецензии по ней не повторяются. */
export const attachPurchaseContract = (purchaseId: number, contractId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseDetail> => {
    const responseData = await apiFetch<PurchaseDetail>(`/spa/api/purchase/purchases/${purchaseId}/contracts`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${getState().auth.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ contractId }),
    });
    dispatch(purchaseDetailSynced(responseData));
    return responseData;
  };

export const detachPurchaseContract = (purchaseId: number, contractId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseDetail> => {
    const responseData = await apiFetch<PurchaseDetail>(
      `/spa/api/purchase/purchases/${purchaseId}/contracts/${contractId}`,
      {
        method: 'DELETE',
        credentials: 'include',
        headers: { Authorization: `Bearer ${getState().auth.accessToken}` },
      },
    );
    dispatch(purchaseDetailSynced(responseData));
    return responseData;
  };

export const renamePurchaseContract = (contractId: number, name: string) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<{ name: string }> =>
    apiFetch<{ name: string }>(`/spa/api/purchase/purchases/approved-contracts/${contractId}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${getState().auth.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name }),
    });

export const updatePurchaseContractStatus = (contractId: number, status: string) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseChoice> =>
    apiFetch<PurchaseChoice>(`/spa/api/purchase/purchases/approved-contracts/${contractId}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${getState().auth.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status }),
    });

export const renamePurchaseFile = (purchaseId: number, fileId: number, originalName: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseFile> => {
    const accessToken = getState().auth.accessToken;
    const responseData = await apiFetch<PurchaseFile>(`/spa/api/purchase/purchases/${purchaseId}/files/${fileId}`, {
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

export const deletePurchaseFile = (purchaseId: number, fileId: number, refresh = fetchPurchaseDetail) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;
    await apiFetch<undefined>(`/spa/api/purchase/purchases/${purchaseId}/files/${fileId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    await dispatch(refresh(purchaseId));
  };

/** Раскладка позиций по счетам и договорам, цвета счетов. Сохраняется сразу, по одной правке. */
export const savePurchaseBindings = (purchaseId: number, payload: PurchaseBindingsPayload) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseDetail> => {
    const responseData = await apiFetch<PurchaseDetail>(`/spa/api/purchase/purchases/${purchaseId}/files/bindings`, {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${getState().auth.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    dispatch(purchaseDetailSynced(responseData));
    return responseData;
  };

/** Перечитать заявку после загрузки или удаления файла в модалке решения, не трогая чужую открытую карточку. */
export const syncPurchaseDetail = (purchaseId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseDetail> => {
    const responseData = await apiFetch<PurchaseDetail>(`/spa/api/purchase/purchases/${purchaseId}`, {
      credentials: 'include',
      headers: { Authorization: `Bearer ${getState().auth.accessToken}` },
    });
    dispatch(purchaseDetailSynced(responseData));
    return responseData;
  };

const purchaseFileEditorPath = (purchaseId: number, fileId: number) =>
  `/spa/api/purchase/purchases/${purchaseId}/files/${fileId}/editor`;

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

/** Договоры. Поиск, фильтр и страница считаются на сервере. */
export const fetchPurchaseApprovedContracts = (params: {
  page: number;
  search: string;
  confirmed: boolean;
  /** Не показывать договор, уже прикреплённый к этой заявке. */
  excludePurchaseId?: number;
}) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchasePagedList<PurchaseApprovedContract>> => {
    const query = new URLSearchParams({
      page: String(params.page),
      page_size: String(DEFAULT_PURCHASE_PAGE_SIZE),
    });
    const search = params.search.trim();
    if (search !== '') {
      query.set('search', search);
    }
    if (params.confirmed) {
      query.set('confirmed', '1');
    }
    if (params.excludePurchaseId != null) {
      query.set('exclude_purchase', String(params.excludePurchaseId));
    }

    return apiFetch<PurchasePagedList<PurchaseApprovedContract>>(
      `/spa/api/purchase/purchases/approved-contracts?${query.toString()}`,
      {
        credentials: 'include',
        headers: { Authorization: `Bearer ${getState().auth.accessToken}` },
      },
    );
  };

/** Заявки, к которым прикреплён договор. */
export const fetchPurchaseContractRequests = (contractId: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<Array<{
    id: number;
    title: string;
    total: number;
    items: Array<{ name: string; quantity: number; amount: number }>;
  }>> =>
    apiFetch<Array<{
      id: number;
      title: string;
      total: number;
      items: Array<{ name: string; quantity: number; amount: number }>;
    }>>(
      `/spa/api/purchase/purchases/approved-contracts/${contractId}/requests`,
      {
        credentials: 'include',
        headers: { Authorization: `Bearer ${getState().auth.accessToken}` },
      },
    );

export const deletePurchaseApprovedContract = (contractId: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    await apiFetch<undefined>(`/spa/api/purchase/purchases/approved-contracts/${contractId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: { Authorization: `Bearer ${getState().auth.accessToken}` },
    });
  };

/** Договор, заведённый в справочнике: обязателен подписанный скан. */
export const createPurchaseApprovedContract = (payload: {
  name: string;
  contract: File | null;
  signed: File[];
  other: File[];
}) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<{ id: number; name: string }> => {
    const body = new FormData();
    body.append('name', payload.name);
    if (payload.contract != null) {
      body.append('contract', payload.contract);
    }
    payload.signed.forEach((file) => body.append('signed[]', file));
    payload.other.forEach((file) => body.append('other[]', file));

    return apiFetch<{ id: number; name: string }>('/spa/api/purchase/purchases/approved-contracts', {
      method: 'POST',
      credentials: 'include',
      headers: { Authorization: `Bearer ${getState().auth.accessToken}` },
      body,
    });
  };

/** Файлы, прикреплённые к договору. */
export const fetchPurchaseContractFiles = (contractId: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<Array<{
    id: number;
    name: string;
    purchaseId: number | null;
    type: PurchaseChoice;
  }>> =>
    apiFetch<Array<{ id: number; name: string; purchaseId: number | null; type: PurchaseChoice }>>(
      `/spa/api/purchase/purchases/approved-contracts/${contractId}/files`,
      {
        credentials: 'include',
        headers: { Authorization: `Bearer ${getState().auth.accessToken}` },
      },
    );

/** Отметка по одному договору: на заявке их может быть несколько. */
export const passPurchaseContractReview = (purchaseId: number, taskId: number, fileId: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    await apiFetch<unknown>(`/spa/api/purchase/purchases/${purchaseId}/tasks/${taskId}/contract-review`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${getState().auth.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ fileId }),
    });
  };

export const savePurchaseFileEditor = (
  purchaseId: number,
  fileId: number,
  session: Pick<PurchaseFileEditorOpen, 'token' | 'mode' | 'config'>,
  acceptRevisions = false,
) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<{ saveId: string; saveAck: boolean }> =>
    apiFetch<{ saveId: string; saveAck: boolean }>(`${purchaseFileEditorPath(purchaseId, fileId)}/save`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${getState().auth.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        key: session.config.document.key,
        mode: session.mode,
        token: session.token,
        acceptRevisions,
      }),
    });


let decisionQueueTicket = 0;
let decisionCountTicket = 0;

export const fetchPurchaseDecisionCount = () =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const { accessToken, user } = getState().auth;
    if (!accessToken || !user) return;
    const ticket = ++decisionCountTicket;
    try {
      const { total } = await apiFetch<{ total: number }>(
        '/spa/api/purchase/purchases/decision-required/count',
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
          isCustomErrorHandler: true,
        },
      );
      if (ticket !== decisionCountTicket || getState().auth.user?.id !== user.id) return;
      if (Number.isSafeInteger(total) && total >= 0) dispatch(purchaseDecisionCountFetched(total));
    } catch {
      return;
    }
  };

export const fetchPurchaseDecisionRequired = (options?: { silent?: boolean; foreground?: boolean }) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseDetail[] | null> => {
    const { accessToken, user } = getState().auth;
    if (!accessToken || !user) return null;
    const ticket = ++decisionQueueTicket;
    const countTicket = decisionCountTicket;
    dispatch(purchaseDecisionQueueFetch(Boolean(options?.foreground)));
    try {
      const data = await apiFetch<{ items: PurchaseDetail[]; total: number }>(
        '/spa/api/purchase/purchases/decision-required',
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
          isCustomErrorHandler: options?.silent,
        },
      );
      if (ticket !== decisionQueueTicket || getState().auth.user?.id !== user.id) return null;
      if (countTicket === decisionCountTicket) {
        ++decisionCountTicket;
        dispatch(purchaseDecisionCountFetched(data.total));
      }
      dispatch(purchaseDecisionQueueFetched(data.items));
      return data.items;
    } catch (error) {
      if (ticket !== decisionQueueTicket || getState().auth.user?.id !== user.id) return null;
      dispatch(purchaseDecisionQueueFetchError());
      if (options?.silent) {
        void dispatch(fetchPurchaseDecisionCount());
        return getState().purchases.decisionQueue;
      }
      throw error;
    }
  };

/**
 * Разбор заявки: правки состава, назначение согласантов и вердикт одним запросом.
 *
 * Одной ручкой намеренно: правки состава без вердикта — это половина решения,
 * и заявка зависала бы между «отредактировано» и «отправлено».
 */
export const sendPurchaseTriage = (purchaseId: number, payload: PurchaseTriagePayload) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<PurchaseDetail> =>
    apiFetch<PurchaseDetail>(`/spa/api/purchase/purchases/${purchaseId}/triage`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${getState().auth.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
