import { apiFetch } from '@/lib/api';
import type {
  VacancyDetail,
  VacancyFilters,
  VacancyListApiResponse,
  VacancyPayload,
} from '@/types/features/vacancies';

import type { AppDispatch, RootState } from '../store';
import {
  vacancyCreate,
  vacancyCreated,
  vacancyCreateError,
  vacancyDetailFetch,
  vacancyDetailFetched,
  vacancyDetailFetchError,
  vacancyListFetch,
  vacancyListFetched,
  vacancyListFetchError,
  vacancyPublish,
  vacancyPublished,
  vacancyPublishError,
  vacancyUpdate,
  vacancyUpdated,
  vacancyUpdateError,
} from './vacancySlice';

import { DEFAULT_VACANCY_PAGE_SIZE } from '@/features/Vacancies/constants';

export interface FetchVacancyListParams {
  page?: number;
  pageSize?: number;
  filters?: Partial<VacancyFilters>;
}

const buildVacancyListQuery = (
  page: number,
  pageSize: number,
  filters: VacancyFilters,
): string => {
  const query = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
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

export const fetchVacancyList = (params: FetchVacancyListParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(vacancyListFetch());

      const state = getState().vacancies;
      const page = params.page ?? state.page ?? 1;
      const pageSize = params.pageSize ?? state.pageSize ?? DEFAULT_VACANCY_PAGE_SIZE;
      const filters = { ...state.filters, ...params.filters };
      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<VacancyListApiResponse>(
        `/spa/api/vacancies?${buildVacancyListQuery(page, pageSize, filters)}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(vacancyListFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      dispatch(vacancyListFetchError(e instanceof Error ? e.message : 'An unknown error occurred'));
      throw e;
    }
  };

export const fetchVacancyDetail = (vacancyId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(vacancyDetailFetch());
      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<VacancyDetail>(`/spa/api/vacancies/${vacancyId}`, {
        method: 'GET',
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      dispatch(vacancyDetailFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      dispatch(vacancyDetailFetchError(e instanceof Error ? e.message : 'An unknown error occurred'));
      throw e;
    }
  };

export const createVacancy = (payload: VacancyPayload) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<VacancyDetail> => {
    dispatch(vacancyCreate());

    try {
      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<VacancyDetail>('/spa/api/vacancies', {
        method: 'POST',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      dispatch(vacancyCreated(responseData));
      return responseData;
    } catch (e: unknown) {
      dispatch(vacancyCreateError(e instanceof Error ? e.message : 'An unknown error occurred'));
      throw e;
    }
  };

export const updateVacancy = (vacancyId: number, payload: VacancyPayload) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<VacancyDetail> => {
    dispatch(vacancyUpdate());

    try {
      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<VacancyDetail>(`/spa/api/vacancies/${vacancyId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      dispatch(vacancyUpdated(responseData));
      return responseData;
    } catch (e: unknown) {
      dispatch(vacancyUpdateError(e instanceof Error ? e.message : 'An unknown error occurred'));
      throw e;
    }
  };

export const publishVacancy = (vacancyId: number, isPublished: boolean) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<VacancyDetail> => {
    dispatch(vacancyPublish());

    try {
      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<VacancyDetail>(`/spa/api/vacancies/${vacancyId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ isPublished }),
      });

      dispatch(vacancyPublished(responseData));
      return responseData;
    } catch (e: unknown) {
      dispatch(vacancyPublishError());
      throw e;
    }
  };
