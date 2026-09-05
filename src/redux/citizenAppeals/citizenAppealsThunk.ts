import { apiFetch } from '@/lib/api';
import { createLatestRequest, isAbortError } from '@/redux/lib/latestRequest';
import type {
  CitizenAppealDetail,
  CitizenAppealDetailApiResponse,
  CitizenAppealFilters,
  CitizenAppealListApiResponse,
  CitizenAppealSort,
  CitizenAppealUpdatePayload,
} from '@/types/features/citizenAppeals';

import type { AppDispatch, RootState } from '../store';
import {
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

const latestCitizenAppealList = createLatestRequest();

export const fetchCitizenAppealList = (params: FetchCitizenAppealListParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const signal = latestCitizenAppealList.next();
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
          signal,
        },
      );

      if (!latestCitizenAppealList.isCurrent(signal)) return responseData;
      dispatch(citizenAppealListFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      if (isAbortError(e)) return;
      // Ошибка устаревшего запроса не должна гасить loading нового.
      if (!latestCitizenAppealList.isCurrent(signal)) return;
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
      dispatch(citizenAppealUpdateError(e instanceof Error ? e.message : 'An unknown error occurred'));
      throw e;
    }
  };
