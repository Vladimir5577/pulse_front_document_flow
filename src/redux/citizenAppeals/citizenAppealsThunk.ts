import { apiFetch, isApiError } from '@/lib/api';
import { i18n } from '@/localization';
import type {
  CallRecordsResponse,
  CallsStatsDepartmentsApiResponse,
  CallsStatsReport,
  CitizenAppealDetail,
  CitizenAppealDetailApiResponse,
  CitizenAppealFilters,
  CitizenAppealListApiResponse,
  CitizenAppealSort,
  CitizenAppealUpdatePayload,
} from '@/types/features/citizenAppeals';

import type { AppDispatch, RootState } from '../store';
import {
  callRecordsFetch,
  callRecordsFetched,
  callRecordsFetchError,
  callsStatsDepartmentsFetch,
  callsStatsDepartmentsFetched,
  callsStatsDepartmentsFetchError,
  callsStatsReportFetch,
  callsStatsReportFetched,
  callsStatsReportFetchError,
  citizenAppealDetailFetch,
  citizenAppealDetailFetched,
  citizenAppealDetailFetchError,
  citizenAppealListFetch,
  citizenAppealListFetched,
  citizenAppealListFetchError,
  citizenAppealUpdate,
  citizenAppealUpdated,
  citizenAppealUpdateError,
} from './citizenAppealsSlice';

export interface FetchCitizenAppealListParams {
  page?: number;
  filters?: Partial<CitizenAppealFilters>;
}

const buildCitizenAppealListQuery = (
  page: number,
  filters: CitizenAppealFilters,
  sort: CitizenAppealSort,
): string => {
  const query = new URLSearchParams({
    page: String(page),
    sort: sort.field,
    order: sort.order,
  });

  if (filters.search.trim()) {
    query.set('search', filters.search.trim());
  }
  if (filters.status) {
    query.set('status', filters.status);
  }
  if (filters.city) {
    query.set('city', filters.city);
  }
  if (filters.appealType) {
    query.set('appealType', filters.appealType);
  }
  if (filters.dateFrom) {
    query.set('dateFrom', filters.dateFrom);
  }
  if (filters.dateTo) {
    query.set('dateTo', filters.dateTo);
  }

  return query.toString();
};

export const fetchCitizenAppealList = (params: FetchCitizenAppealListParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(citizenAppealListFetch());

      const state = getState().citizenAppeals;
      const page = params.page ?? state.page ?? 1;
      const filters = { ...state.filters, ...params.filters };
      const sort = state.sort;
      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<CitizenAppealListApiResponse>(
        `/spa/api/external-api/citizen-appeals?${buildCitizenAppealListQuery(page, filters, sort)}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(citizenAppealListFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      dispatch(citizenAppealListFetchError(e instanceof Error ? e.message : 'An unknown error occurred'));
      throw e;
    }
  };

export const fetchCitizenAppealDetail = (appealId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(citizenAppealDetailFetch());
      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<CitizenAppealDetailApiResponse>(
        `/spa/api/external-api/citizen-appeals/${appealId}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(citizenAppealDetailFetched(responseData.data));
      return responseData.data;
    } catch (e: unknown) {
      dispatch(citizenAppealDetailFetchError(e instanceof Error ? e.message : 'An unknown error occurred'));
      throw e;
    }
  };

export const updateCitizenAppeal = (appealId: number, payload: CitizenAppealUpdatePayload) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<CitizenAppealDetail> => {
    dispatch(citizenAppealUpdate());

    try {
      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<CitizenAppealDetailApiResponse>(
        `/spa/api/external-api/citizen-appeals/${appealId}`,
        {
          method: 'PATCH',
          credentials: 'include',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        },
      );

      dispatch(citizenAppealUpdated(responseData.data));
      return responseData.data;
    } catch (e: unknown) {
      dispatch(citizenAppealUpdateError());
      throw e;
    }
  };

const FREEPBX_API_BASE = '/spa/api/external-api/freepbx';

function formatCallsStatsApiError(error: unknown, fallback: string): string {
  if (isApiError(error)) {
    const translated = error.message ? i18n(error.message) : '';
    if (translated) return translated;
    return error.status ? `${fallback} (HTTP ${error.status})` : fallback;
  }
  if (error instanceof TypeError && error.message === 'Failed to fetch') {
    return 'Не удалось подключиться к серверу. Проверьте соединение.';
  }
  return error instanceof Error && error.message ? error.message : fallback;
}

export const fetchCallsStatsDepartments = () =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(callsStatsDepartmentsFetch());
    try {
      const accessToken = getState().auth.accessToken;
      const data = await apiFetch<CallsStatsDepartmentsApiResponse>(
        `${FREEPBX_API_BASE}/departments`,
        {
          method: 'GET',
          credentials: 'include',
          isCustomErrorHandler: true,
          headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
        },
      );
      dispatch(callsStatsDepartmentsFetched(data.items ?? []));
      return data.items ?? [];
    } catch (e: unknown) {
      const message = formatCallsStatsApiError(
        e,
        'Не удалось загрузить справочник подразделений.',
      );
      dispatch(callsStatsDepartmentsFetchError(message));
      return null;
    }
  };

export interface FetchCallsStatsReportParams {
  dateFrom: string;
  dateTo: string;
  /** `null` — все подразделения (параметр `numbers` не передаётся). */
  numbers: string[] | null;
}

export const fetchCallsStatsReport = (params: FetchCallsStatsReportParams) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(callsStatsReportFetch());
    try {
      const query = new URLSearchParams({
        dateFrom: params.dateFrom,
        dateTo: params.dateTo,
        refresh: 'true',
      });
      if (params.numbers !== null) {
        query.set('numbers', params.numbers.join(','));
      }

      const accessToken = getState().auth.accessToken;
      const report = await apiFetch<CallsStatsReport>(
        `${FREEPBX_API_BASE}/report?${query.toString()}`,
        {
          method: 'GET',
          credentials: 'include',
          isCustomErrorHandler: true,
          headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
        },
      );

      dispatch(
        callsStatsReportFetched({
          report,
          query: {
            dateFrom: params.dateFrom,
            dateTo: params.dateTo,
            numbers: params.numbers ? [...params.numbers] : null,
          },
        }),
      );
      return report;
    } catch (e: unknown) {
      const message = formatCallsStatsApiError(
        e,
        'Не удалось получить статистику звонков из FreePBX.',
      );
      dispatch(callsStatsReportFetchError(message));
      return null;
    }
  };

export interface FetchCallRecordsParams {
  date: string;
  number: string;
}

export const fetchCallRecords = (params: FetchCallRecordsParams) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(callRecordsFetch());
    try {
      const query = new URLSearchParams({
        date: params.date,
        number: params.number,
        refresh: 'true',
      });

      const accessToken = getState().auth.accessToken;
      const data = await apiFetch<CallRecordsResponse>(
        `${FREEPBX_API_BASE}/records?${query.toString()}`,
        {
          method: 'GET',
          credentials: 'include',
          isCustomErrorHandler: true,
          headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
        },
      );

      dispatch(callRecordsFetched(data));
      return data;
    } catch (e: unknown) {
      const message = formatCallsStatsApiError(
        e,
        'Не удалось получить записи звонков из FreePBX.',
      );
      dispatch(callRecordsFetchError(message));
      return null;
    }
  };
