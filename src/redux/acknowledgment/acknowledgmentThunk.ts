import { apiFetch } from '@/lib/api';
import type {
  AckAssignee,
  AckCategory,
  AckDocument,
  AckDocumentPayload,
  AckFile,
  AckListResponse,
  AckReportFilter,
  AckReportResponse,
  AckStatus,
} from '@/types/features/acknowledgment';

import type { AppDispatch, RootState } from '../store';
import {
  ackAction,
  ackActionDone,
  ackAdminDocumentFetch,
  ackAdminDocumentFetchError,
  ackAdminDocumentFetched,
  ackAdminDocumentRemoved,
  ackAdminDocumentReplaced,
  ackAdminFileAdded,
  ackAdminFileRemoved,
  ackAdminListFetch,
  ackAdminListFetchError,
  ackAdminListFetched,
  ackCategoriesFetch,
  ackCategoriesFetchError,
  ackCategoriesFetched,
  ackDocumentFetch,
  ackDocumentFetchError,
  ackDocumentFetched,
  ackMyFetch,
  ackMyFetchError,
  ackMyFetched,
  ackPendingCountFetched,
  ackPreviewDocumentFetch,
  ackPreviewDocumentFetchError,
  ackPreviewDocumentFetched,
  ackReportFetch,
  ackReportFetchError,
  ackReportFetched,
  ackStatusSet,
} from './acknowledgmentSlice';

const BASE = '/spa/api/acknowledgment';
const ADMIN = `${BASE}/admin/documents`;

const authHeaders = (accessToken: string | null): HeadersInit => ({
  Authorization: `Bearer ${accessToken}`,
});

const jsonHeaders = (accessToken: string | null): HeadersInit => ({
  ...authHeaders(accessToken),
  'Content-Type': 'application/json',
});

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : 'Не удалось выполнить запрос';

export const fetchAckPendingCount = () =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      const data = await apiFetch<{ count: number }>(`${BASE}/pending-count`, {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(getState().auth.accessToken),
        isCustomErrorHandler: true,
      });
      dispatch(ackPendingCountFetched(data.count));
    } catch {
      // счётчик фоновый: тост на каждом тике только шумит
    }
  };

export const fetchAckMyDocuments = (params: { history?: boolean; page?: number } = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(ackMyFetch());
    try {
      const query = new URLSearchParams();
      if (params.history) {
        query.set('status', 'history');
        query.set('page', String(params.page ?? 1));
      }
      const suffix = query.toString() ? `?${query}` : '';
      const data = await apiFetch<AckListResponse>(`${BASE}/documents${suffix}`, {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(getState().auth.accessToken),
      });
      dispatch(ackMyFetched(data));
      if (!params.history) {
        dispatch(ackPendingCountFetched(data.total));
      }
      return data;
    } catch (error) {
      dispatch(ackMyFetchError(errorMessage(error)));
      throw error;
    }
  };

export const fetchAckDocument = (id: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(ackDocumentFetch(id));
    try {
      const data = await apiFetch<AckDocument>(`${BASE}/documents/${id}`, {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(getState().auth.accessToken),
      });
      dispatch(ackDocumentFetched(data));
      return data;
    } catch (error) {
      // Раньше здесь строка из списка выдавалась за полностью загруженный
      // документ: ошибка (403/404/сеть) молча пряталась, человек работал с
      // неполными данными. Ошибку показываем, превью подставляет сама панель.
      dispatch(ackDocumentFetchError({ id, message: errorMessage(error) }));
      throw error;
    }
  };

/** Read-only снимок документа ознакомления без перезаписи `document` / `adminDocument` правой панели. */
export const fetchAckDocumentSnapshot = (
  id: number,
  options: { signal?: AbortSignal; silent?: boolean } = {},
) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<AckDocument> =>
    apiFetch<AckDocument>(`${BASE}/documents/${id}`, {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken),
      signal: options.signal,
      isCustomErrorHandler: options.silent === true,
    });

/** Быстрый просмотр карточки в модалке: отдельный слот `previewDocument`, без влияния на правую панель. */
export const fetchAckPreviewDocument = (id: number, signal?: AbortSignal) =>
  async (dispatch: AppDispatch) => {
    dispatch(ackPreviewDocumentFetch(id));
    try {
      const data = await dispatch(fetchAckDocumentSnapshot(id, { signal, silent: true }));
      if (signal?.aborted) return null;
      dispatch(ackPreviewDocumentFetched(data));
      return data;
    } catch (error) {
      if (signal?.aborted || (error instanceof DOMException && error.name === 'AbortError')) {
        return null;
      }
      dispatch(ackPreviewDocumentFetchError(id));
      return null;
    }
  };

export const setAckDocumentStatus = (id: number, status: AckStatus, comment?: string) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(ackAction());
    try {
      const data = await apiFetch<AckDocument>(`${BASE}/documents/${id}/status`, {
        method: 'POST',
        credentials: 'include',
        headers: jsonHeaders(getState().auth.accessToken),
        body: JSON.stringify({ status, comment: comment || undefined }),
      });
      dispatch(ackStatusSet(data));
      return data;
    } catch (error) {
      dispatch(ackActionDone());
      throw error;
    }
  };

export const fetchAckCategories = () =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(ackCategoriesFetch());
    try {
      const data = await apiFetch<{ items: AckCategory[] }>(`${BASE}/categories`, {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(getState().auth.accessToken),
      });
      dispatch(ackCategoriesFetched(data.items));
      return data.items;
    } catch (error) {
      dispatch(ackCategoriesFetchError());
      throw error;
    }
  };

export const createAckCategory = (name: string, sort?: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const created = await apiFetch<AckCategory>(`${BASE}/categories`, {
      method: 'POST',
      credentials: 'include',
      headers: jsonHeaders(getState().auth.accessToken),
      body: JSON.stringify({ name, sort }),
    });
    await dispatch(fetchAckCategories());
    return created;
  };

export const updateAckCategory = (id: number, name: string, sort?: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const updated = await apiFetch<AckCategory>(`${BASE}/categories/${id}`, {
      method: 'PUT',
      credentials: 'include',
      headers: jsonHeaders(getState().auth.accessToken),
      body: JSON.stringify({ name, sort }),
    });
    await dispatch(fetchAckCategories());
    return updated;
  };

export const deleteAckCategory = (id: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    await apiFetch<{ success: boolean }>(`${BASE}/categories/${id}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken),
    });
    await dispatch(fetchAckCategories());
  };

export const fetchAckAdminDocuments = (params: {
  page?: number;
  categoryId?: number | null;
  includeArchived?: boolean;
} = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(ackAdminListFetch());
    try {
      const query = new URLSearchParams({ page: String(params.page ?? 1) });
      if (params.categoryId) query.set('categoryId', String(params.categoryId));
      if (params.includeArchived) query.set('includeArchived', '1');
      const data = await apiFetch<AckListResponse>(`${ADMIN}?${query}`, {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(getState().auth.accessToken),
      });
      dispatch(ackAdminListFetched(data));
      return data;
    } catch (error) {
      dispatch(ackAdminListFetchError(errorMessage(error)));
      throw error;
    }
  };

export const createAckDocument = (payload: AckDocumentPayload) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(ackAction());
    try {
      const data = await apiFetch<AckDocument>(ADMIN, {
        method: 'POST',
        credentials: 'include',
        headers: jsonHeaders(getState().auth.accessToken),
        body: JSON.stringify(payload),
      });
      dispatch(ackActionDone());
      return data;
    } catch (error) {
      dispatch(ackActionDone());
      throw error;
    }
  };

export const updateAckDocument = (id: number, payload: Partial<AckDocumentPayload>) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(ackAction());
    try {
      const data = await apiFetch<AckDocument>(`${ADMIN}/${id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: jsonHeaders(getState().auth.accessToken),
        body: JSON.stringify(payload),
      });
      dispatch(ackAdminDocumentReplaced(data));
      return data;
    } catch (error) {
      dispatch(ackActionDone());
      throw error;
    }
  };

export const fetchAckAdminDocument = (id: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(ackAdminDocumentFetch(id));
    try {
      const accessToken = getState().auth.accessToken;
      const card = await apiFetch<AckDocument>(`${BASE}/documents/${id}`, {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(accessToken),
      });
      const isDraft = !card.publishedAt && !card.archivedAt;
      const needReport = !isDraft || card.audience === 'SELECTED';
      const withFiles: AckDocument = { ...card, isDraft, files: card.files ?? [] };
      dispatch(ackAdminDocumentFetched(withFiles));

      if (!needReport) {
        return withFiles;
      }

      const report = await apiFetch<AckReportResponse>(`${ADMIN}/${id}/report?page=1`, {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(accessToken),
      });
      const merged: AckDocument = {
        ...withFiles,
        ...report.document,
        description: card.description ?? report.document.description,
        files: card.files ?? withFiles.files,
        isOverdue: card.isOverdue,
      };
      dispatch(ackAdminDocumentFetched(merged));
      dispatch(ackReportFetched(report));
      return merged;
    } catch (error) {
      dispatch(ackAdminDocumentFetchError({ id, message: errorMessage(error) }));
      throw error;
    }
  };

export const fetchAckAdminReport = (
  id: number,
  params: { page?: number; filter?: AckReportFilter | '' } = {},
) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(ackReportFetch());
    try {
      const query = new URLSearchParams({ page: String(params.page ?? 1) });
      if (params.filter) query.set('filter', params.filter);
      const data = await apiFetch<AckReportResponse>(`${ADMIN}/${id}/report?${query}`, {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(getState().auth.accessToken),
      });
      dispatch(ackReportFetched(data));
      return data;
    } catch (error) {
      dispatch(ackReportFetchError());
      throw error;
    }
  };

/** Состав SELECTED для правки черновика: отдельного списка назначенных нет, берём из отчёта. */
export const fetchAckSelectedAssignees = (id: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<AckAssignee[]> => {
    const accessToken = getState().auth.accessToken;
    const items: AckAssignee[] = [];
    let page = 1;
    let total = Number.POSITIVE_INFINITY;
    // ponytail: листаем report по 50; если SELECTED раздуют до тысяч — нужен отдельный assignees endpoint
    while (items.length < total && page <= 40) {
      const data = await apiFetch<AckReportResponse>(`${ADMIN}/${id}/report?page=${page}`, {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(accessToken),
      });
      total = data.total;
      for (const row of data.items) {
        items.push({ id: row.userId, name: row.name });
      }
      if (data.items.length === 0) break;
      page += 1;
    }
    return items;
  };

export const uploadAckDocumentFile = (documentId: number, file: File) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const formData = new FormData();
    formData.append('file', file);
    const created = await apiFetch<AckFile>(`${ADMIN}/${documentId}/files`, {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken),
      body: formData,
    });
    dispatch(ackAdminFileAdded(created));
    return created;
  };

export const deleteAckDocumentFile = (documentId: number, fileId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    await apiFetch<{ success: boolean }>(`${ADMIN}/${documentId}/files/${fileId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken),
    });
    dispatch(ackAdminFileRemoved(fileId));
  };

export const publishAckDocument = (id: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(ackAction());
    try {
      const data = await apiFetch<AckDocument>(`${ADMIN}/${id}/publish`, {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(getState().auth.accessToken),
      });
      dispatch(ackAdminDocumentReplaced(data));
      return data;
    } catch (error) {
      dispatch(ackActionDone());
      throw error;
    }
  };

export const archiveAckDocument = (id: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(ackAction());
    try {
      const data = await apiFetch<AckDocument>(`${ADMIN}/${id}/archive`, {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(getState().auth.accessToken),
      });
      dispatch(ackAdminDocumentReplaced(data));
      return data;
    } catch (error) {
      dispatch(ackActionDone());
      throw error;
    }
  };

export const deleteAckDocument = (id: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(ackAction());
    try {
      await apiFetch<{ success: boolean }>(`${ADMIN}/${id}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: authHeaders(getState().auth.accessToken),
      });
      dispatch(ackAdminDocumentRemoved(id));
    } catch (error) {
      dispatch(ackActionDone());
      throw error;
    }
  };
