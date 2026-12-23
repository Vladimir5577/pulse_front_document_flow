import { apiFetch, isApiError } from '@/lib/api';
import { i18n } from '@/localization';
import type {
  AnalyticsAdminBoardDetailResponse,
  AnalyticsAdminBoardItem,
  AnalyticsAdminBoardPayload,
  AnalyticsAdminBoardsListResponse,
  AnalyticsAdminBoardVersionItem,
  AnalyticsAdminMetricItem,
  AnalyticsAdminMetricPayload,
  AnalyticsAdminMetricsFilters,
  AnalyticsAdminMetricsListResponse,
  AnalyticsAdminVersionEditorResponse,
  AnalyticsAdminVersionMetricWriteItem,
} from '@/types/features/analyticsSettings';

import type { AppDispatch, RootState } from '../store';
import {
  boardDeleteEnd,
  boardDeleteStart,
  boardDeleteSuccess,
  boardDetailFetchError,
  boardDetailFetchStart,
  boardDetailFetchSuccess,
  boardDetailUpdated,
  boardSaveEnd,
  boardSaveStart,
  boardSaveSuccess,
  boardsFetchError,
  boardsFetchStart,
  boardsFetchSuccess,
  metricDeleteEnd,
  metricDeleteStart,
  metricDeleteSuccess,
  metricSaveEnd,
  metricSaveStart,
  metricsFetchError,
  metricsFetchStart,
  metricsFetchSuccess,
  setMetricsPage,
  versionActionEnd,
  versionActionStart,
  versionEditorFetchError,
  versionEditorFetchStart,
  versionEditorFetchSuccess,
  versionEditorSaveEnd,
  versionEditorSaveStart,
  versionEditorSaveSuccess,
} from './analyticsSettingsSlice';

const BASE = '/spa/api/analytics/admin';

function formatSettingsError(error: unknown, fallback: string): string {
  if (isApiError(error) && error.message) {
    return i18n(error.message) || fallback;
  }
  if (error instanceof Error && error.message) {
    return i18n(error.message);
  }
  return fallback;
}

function adminRequest<T>(
  getState: () => RootState,
  path: string,
  init?: { method?: string; body?: unknown },
): Promise<T> {
  const accessToken = getState().auth.accessToken;
  const headers: Record<string, string> = {};
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }
  if (init?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  return apiFetch<T>(`${BASE}${path}`, {
    method: init?.method ?? 'GET',
    credentials: 'include',
    headers,
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
}

// --- Метрики ---

export const fetchAnalyticsAdminMetrics =
  (filtersOverride?: Partial<AnalyticsAdminMetricsFilters>) =>
    async (dispatch: AppDispatch, getState: () => RootState) => {
      try {
        dispatch(metricsFetchStart());
        const {
          metricsFilters: current,
          metricsSort,
          metricsPage,
          metricsPageSize,
        } = getState().analyticsSettings;
        const filters = { ...current, ...filtersOverride };

        const query = new URLSearchParams();
        query.set('page', String(metricsPage));
        query.set('page_size', String(metricsPageSize));
        if (filters.search.trim()) query.set('search', filters.search.trim());
        if (filters.category) query.set('category', filters.category);
        if (filters.type) query.set('type', filters.type);
        if (filters.isActive !== '') query.set('is_active', filters.isActive);
        if (metricsSort) {
          query.set('sort', metricsSort.column);
          query.set('order', metricsSort.order);
        }

        const data = await adminRequest<AnalyticsAdminMetricsListResponse>(
          getState,
          `/metrics?${query.toString()}`,
        );
        dispatch(metricsFetchSuccess(data));
        return data;
      } catch (error: unknown) {
        dispatch(metricsFetchError(formatSettingsError(error, 'Не удалось загрузить список метрик')));
        return null;
      }
    };

export const createAnalyticsAdminMetric =
  (payload: AnalyticsAdminMetricPayload) =>
    async (dispatch: AppDispatch, getState: () => RootState) => {
      try {
        dispatch(metricSaveStart());
        const data = await adminRequest<{ item: AnalyticsAdminMetricItem }>(getState, '/metrics', {
          method: 'POST',
          body: payload,
        });
        void dispatch(fetchAnalyticsAdminMetrics());
        return data.item;
      } finally {
        dispatch(metricSaveEnd());
      }
    };

export const updateAnalyticsAdminMetric =
  (id: number, payload: AnalyticsAdminMetricPayload) =>
    async (dispatch: AppDispatch, getState: () => RootState) => {
      try {
        dispatch(metricSaveStart());
        const data = await adminRequest<{ item: AnalyticsAdminMetricItem }>(getState, `/metrics/${id}`, {
          method: 'PUT',
          body: payload,
        });
        void dispatch(fetchAnalyticsAdminMetrics());
        return data.item;
      } finally {
        dispatch(metricSaveEnd());
      }
    };

export const deleteAnalyticsAdminMetric =
  (id: number, onPageChange?: (page: number) => void) =>
    async (dispatch: AppDispatch, getState: () => RootState) => {
      try {
        dispatch(metricDeleteStart(id));
        await adminRequest<{ deleted: boolean }>(getState, `/metrics/${id}`, { method: 'DELETE' });
        const { metrics, metricsPage } = getState().analyticsSettings;
        dispatch(metricDeleteSuccess(id));
        if (metrics.length <= 1 && metricsPage > 1) {
          const prevPage = metricsPage - 1;
          dispatch(setMetricsPage(prevPage));
          if (onPageChange) {
            onPageChange(prevPage);
          } else {
            await dispatch(fetchAnalyticsAdminMetrics());
          }
        } else {
          await dispatch(fetchAnalyticsAdminMetrics());
        }
      } finally {
        dispatch(metricDeleteEnd());
      }
    };

// --- Доски и версии ---

export const fetchAnalyticsAdminBoards =
  () => async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(boardsFetchStart());
      const data = await adminRequest<AnalyticsAdminBoardsListResponse>(getState, '/boards');
      dispatch(boardsFetchSuccess(data));
      return data;
    } catch (error: unknown) {
      dispatch(boardsFetchError(formatSettingsError(error, 'Не удалось загрузить список досок')));
      return null;
    }
  };

export const fetchAnalyticsAdminBoardDetail =
  (id: number) => async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(boardDetailFetchStart());
      const data = await adminRequest<AnalyticsAdminBoardDetailResponse>(getState, `/boards/${id}`);
      dispatch(boardDetailFetchSuccess(data));
      return data;
    } catch (error: unknown) {
      dispatch(boardDetailFetchError(formatSettingsError(error, 'Не удалось загрузить доску')));
      return null;
    }
  };

export const createAnalyticsAdminBoard =
  (payload: AnalyticsAdminBoardPayload) =>
    async (dispatch: AppDispatch, getState: () => RootState) => {
      try {
        dispatch(boardSaveStart());
        const data = await adminRequest<{ item: AnalyticsAdminBoardItem }>(getState, '/boards', {
          method: 'POST',
          body: payload,
        });
        dispatch(boardSaveSuccess(data.item));
        return data.item;
      } finally {
        dispatch(boardSaveEnd());
      }
    };

export const updateAnalyticsAdminBoard =
  (id: number, payload: AnalyticsAdminBoardPayload) =>
    async (dispatch: AppDispatch, getState: () => RootState) => {
      try {
        dispatch(boardSaveStart());
        const data = await adminRequest<{ item: AnalyticsAdminBoardItem }>(getState, `/boards/${id}`, {
          method: 'PUT',
          body: payload,
        });
        dispatch(boardSaveSuccess(data.item));
        return data.item;
      } finally {
        dispatch(boardSaveEnd());
      }
    };

export const deleteAnalyticsAdminBoard =
  (id: number) => async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(boardDeleteStart(id));
      await adminRequest<{ deleted: boolean }>(getState, `/boards/${id}`, { method: 'DELETE' });
      dispatch(boardDeleteSuccess(id));
    } finally {
      dispatch(boardDeleteEnd());
    }
  };

export const cloneAnalyticsAdminBoardVersion =
  (boardId: number, sourceVersionId: number) =>
    async (dispatch: AppDispatch, getState: () => RootState) => {
      try {
        dispatch(versionActionStart({ type: 'clone' }));
        const data = await adminRequest<{
          version: AnalyticsAdminBoardVersionItem;
          board: AnalyticsAdminBoardItem;
        }>(getState, `/boards/${boardId}/clone`, {
          method: 'POST',
          body: { sourceVersionId },
        });
        dispatch(boardDetailUpdated(data.board));
        return data;
      } finally {
        dispatch(versionActionEnd());
      }
    };

export const publishAnalyticsAdminBoardVersion =
  (boardId: number, versionId: number) =>
    async (dispatch: AppDispatch, getState: () => RootState) => {
      try {
        dispatch(versionActionStart({ type: 'publish', versionId }));
        const data = await adminRequest<{ board: AnalyticsAdminBoardItem }>(
          getState,
          `/boards/${boardId}/versions/${versionId}/publish`,
          { method: 'POST' },
        );
        dispatch(boardDetailUpdated(data.board));
        return data.board;
      } finally {
        dispatch(versionActionEnd());
      }
    };

export const deleteAnalyticsAdminBoardVersion =
  (boardId: number, versionId: number) =>
    async (dispatch: AppDispatch, getState: () => RootState) => {
      try {
        dispatch(versionActionStart({ type: 'delete', versionId }));
        const data = await adminRequest<{ deleted: boolean; board: AnalyticsAdminBoardItem }>(
          getState,
          `/boards/${boardId}/versions/${versionId}`,
          { method: 'DELETE' },
        );
        dispatch(boardDetailUpdated(data.board));
        return data.board;
      } finally {
        dispatch(versionActionEnd());
      }
    };

// --- Редактор состава метрик версии ---

export const fetchAnalyticsAdminVersionEditor =
  (boardId: number, versionId: number) =>
    async (dispatch: AppDispatch, getState: () => RootState) => {
      try {
        dispatch(versionEditorFetchStart());
        const data = await adminRequest<AnalyticsAdminVersionEditorResponse>(
          getState,
          `/boards/${boardId}/versions/${versionId}`,
        );
        dispatch(versionEditorFetchSuccess(data));
        return data;
      } catch (error: unknown) {
        dispatch(
          versionEditorFetchError(formatSettingsError(error, 'Не удалось загрузить состав версии')),
        );
        return null;
      }
    };

export const saveAnalyticsAdminVersionMetrics =
  (boardId: number, versionId: number, metrics: AnalyticsAdminVersionMetricWriteItem[]) =>
    async (dispatch: AppDispatch, getState: () => RootState) => {
      try {
        dispatch(versionEditorSaveStart());
        const data = await adminRequest<AnalyticsAdminVersionEditorResponse>(
          getState,
          `/boards/${boardId}/versions/${versionId}/metrics`,
          {
            method: 'PUT',
            body: { metrics },
          },
        );
        dispatch(versionEditorSaveSuccess(data));
        return data;
      } finally {
        dispatch(versionEditorSaveEnd());
      }
    };
