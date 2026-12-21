import {
  confirmAnalyticsReportApi,
  deleteAnalyticsReportApi,
  fetchAnalyticsAvailableBoardsApi,
  fetchAnalyticsReportsListApi,
  formatReportApiError,
} from '@/features/Analytics/AnalyticsReports/analyticsReportsApi';
import type { AnalyticsReportListFilters } from '@/types/features/analyticsReports';

import type { AppDispatch, RootState } from '../store';
import {
  availableBoardsFetch,
  availableBoardsFetched,
  availableBoardsFetchError,
  reportActionEnd,
  reportActionStart,
  reportListItemUpdated,
  reportsListFetch,
  reportsListFetched,
  reportsListFetchError,
  setReportsPage,
} from './analyticsReportsSlice';

export interface FetchAnalyticsReportsListParams {
  page?: number;
  pageSize?: number;
  filters?: Partial<AnalyticsReportListFilters>;
}

export const fetchAnalyticsReportsList = (params: FetchAnalyticsReportsListParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(reportsListFetch());

      const state = getState().analyticsReports;
      const page = params.page ?? state.page;
      const pageSize = params.pageSize ?? state.pageSize;
      const filters: AnalyticsReportListFilters = {
        ...state.filters,
        ...params.filters,
      };

      const responseData = await fetchAnalyticsReportsListApi(page, pageSize, filters);

      dispatch(
        reportsListFetched({
          response: responseData,
          page: responseData.pagination.current_page,
          pageSize,
        }),
      );
      return responseData;
    } catch (e: unknown) {
      dispatch(
        reportsListFetchError(formatReportApiError(e, 'Не удалось загрузить список отчётов')),
      );
      throw e;
    }
  };

export const fetchAnalyticsAvailableBoards = () =>
  async (dispatch: AppDispatch) => {
    try {
      dispatch(availableBoardsFetch());
      const responseData = await fetchAnalyticsAvailableBoardsApi();
      dispatch(availableBoardsFetched(responseData.items));
      return responseData.items;
    } catch (e: unknown) {
      dispatch(
        availableBoardsFetchError(
          formatReportApiError(e, 'Не удалось загрузить список доступных досок'),
        ),
      );
      throw e;
    }
  };

async function reloadListAfterItemRemoval(
  dispatch: AppDispatch,
  getState: () => RootState,
  onPageChange?: (page: number) => void,
): Promise<void> {
  const state = getState().analyticsReports;
  if (state.items.length === 1 && state.page > 1) {
    const prevPage = state.page - 1;
    dispatch(setReportsPage(prevPage));
    if (onPageChange) {
      onPageChange(prevPage);
    } else {
      await dispatch(fetchAnalyticsReportsList({ page: prevPage }));
    }
  } else {
    await dispatch(fetchAnalyticsReportsList({ page: state.page }));
  }
}

export const confirmAnalyticsReport = (id: number, onPageChange?: (page: number) => void) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(reportActionStart(id));
    try {
      const responseData = await confirmAnalyticsReportApi(id);
      if (getState().analyticsReports.filters.status === 'draft') {
        await reloadListAfterItemRemoval(dispatch, getState, onPageChange);
      } else {
        dispatch(reportListItemUpdated(responseData.report));
      }
      return responseData;
    } finally {
      dispatch(reportActionEnd(id));
    }
  };

export const deleteAnalyticsReport = (id: number, onPageChange?: (page: number) => void) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(reportActionStart(id));
    try {
      const responseData = await deleteAnalyticsReportApi(id);
      await reloadListAfterItemRemoval(dispatch, getState, onPageChange);
      return responseData;
    } finally {
      dispatch(reportActionEnd(id));
    }
  };
