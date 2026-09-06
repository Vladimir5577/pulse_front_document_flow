import { apiFetch } from '@/lib/api';
import { createLatestRequest, isAbortError } from '@/redux/lib/latestRequest';
import type {
  VacancyDetail,
  VacancyDetailApiResponse,
  VacancyFilters,
  VacancyListApiResponse,
  VacancyPayload,
} from '@/types/features/vacancies';

import type { AppDispatch, RootState } from '../store';
import {
  vacancyDetailFetch,
  vacancyDetailFetched,
  vacancyDetailFetchError,
  vacancyListFetch,
  vacancyListFetched,
  vacancyListFetchError,
  vacancyPublish,
  vacancyPublished,
  vacancyPublishError,
  vacancySave,
  vacancySaved,
  vacancySaveError,
} from './vacancySlice';

export interface FetchVacancyListParams {
  page?: number;
  filters?: Partial<VacancyFilters>;
}

const buildVacancyListQuery = (page: number, filters: VacancyFilters): string => {
  const query = new URLSearchParams({
    page: String(page),
    sort: 'sortOrder',
    order: 'asc',
  });

  if (filters.search.trim()) {
    query.set('search', filters.search.trim());
  }
  if (filters.city) {
    query.set('city', filters.city);
  }
  if (filters.employmentType) {
    query.set('employmentType', filters.employmentType);
  }
  if (filters.experience) {
    query.set('experience', filters.experience);
  }
  if (filters.isPublished) {
    query.set('isPublished', filters.isPublished);
  }

  return query.toString();
};

const latestVacancyList = createLatestRequest();

export const fetchVacancyList = (params: FetchVacancyListParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const signal = latestVacancyList.next();
    try {
      dispatch(vacancyListFetch());

      const state = getState().vacancies;
      const page = params.page ?? state.page ?? 1;
      const filters = { ...state.filters, ...params.filters };
      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<VacancyListApiResponse>(
        `/spa/api/external-api/vacancies?${buildVacancyListQuery(page, filters)}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
          signal,
        },
      );

      if (!latestVacancyList.isCurrent(signal)) return responseData;
      dispatch(vacancyListFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      if (isAbortError(e)) return;
      // Ошибка устаревшего запроса не должна гасить loading нового.
      if (!latestVacancyList.isCurrent(signal)) return;
      dispatch(vacancyListFetchError(e instanceof Error ? e.message : 'An unknown error occurred'));
      throw e;
    }
  };

export const fetchVacancyDetail = (vacancyId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(vacancyDetailFetch());
      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<VacancyDetailApiResponse>(
        `/spa/api/external-api/vacancies/${vacancyId}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(vacancyDetailFetched(responseData.data));
      return responseData.data;
    } catch (e: unknown) {
      dispatch(vacancyDetailFetchError(e instanceof Error ? e.message : 'An unknown error occurred'));
      throw e;
    }
  };

export const publishVacancy = (vacancyId: number, isPublished: boolean) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<VacancyDetail> => {
    dispatch(vacancyPublish());

    try {
      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<VacancyDetailApiResponse>(
        `/spa/api/external-api/vacancies/${vacancyId}/publish`,
        {
          method: 'PATCH',
          credentials: 'include',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ isPublished }),
        },
      );

      dispatch(vacancyPublished(responseData.data));
      return responseData.data;
    } catch (e: unknown) {
      dispatch(vacancyPublishError());
      throw e;
    }
  };

export const createVacancy = (payload: VacancyPayload) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<VacancyDetail> => {
    dispatch(vacancySave());

    try {
      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<VacancyDetailApiResponse>('/spa/api/external-api/vacancies', {
        method: 'POST',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      dispatch(vacancySaved(responseData.data));
      return responseData.data;
    } catch (e: unknown) {
      dispatch(vacancySaveError(e instanceof Error ? e.message : 'An unknown error occurred'));
      throw e;
    }
  };

export const updateVacancy = (vacancyId: number, payload: VacancyPayload) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<VacancyDetail> => {
    dispatch(vacancySave());

    try {
      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<VacancyDetailApiResponse>(
        `/spa/api/external-api/vacancies/${vacancyId}`,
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

      dispatch(vacancySaved(responseData.data));
      return responseData.data;
    } catch (e: unknown) {
      dispatch(vacancySaveError(e instanceof Error ? e.message : 'An unknown error occurred'));
      throw e;
    }
  };
