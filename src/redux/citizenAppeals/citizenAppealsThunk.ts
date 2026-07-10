import { apiFetch } from '@/lib/api';
import type {
  CitizenAppealDetail,
  CitizenAppealFilters,
  CitizenAppealListApiResponse,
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

import { DEFAULT_CITIZEN_APPEAL_PAGE_SIZE } from '@/features/CitizenAppeals/constants';

export interface FetchCitizenAppealListParams {
  page?: number;
  pageSize?: number;
  filters?: Partial<CitizenAppealFilters>;
}

const buildCitizenAppealListQuery = (
  page: number,
  pageSize: number,
  filters: CitizenAppealFilters,
): string => {
  const query = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
    sort: 'id',
    order: 'desc',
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
      const pageSize = params.pageSize ?? state.pageSize ?? DEFAULT_CITIZEN_APPEAL_PAGE_SIZE;
      const filters = { ...state.filters, ...params.filters };
      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<CitizenAppealListApiResponse>(
        `/spa/api/citizen-appeals?${buildCitizenAppealListQuery(page, pageSize, filters)}`,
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

      const responseData = await apiFetch<CitizenAppealDetail>(`/spa/api/citizen-appeals/${appealId}`, {
        method: 'GET',
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      dispatch(citizenAppealDetailFetched(responseData));
      return responseData;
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
      const responseData = await apiFetch<CitizenAppealDetail>(`/spa/api/citizen-appeals/${appealId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      dispatch(citizenAppealUpdated(responseData));
      return responseData;
    } catch (e: unknown) {
      dispatch(citizenAppealUpdateError(e instanceof Error ? e.message : 'An unknown error occurred'));
      throw e;
    }
  };
