import { apiFetch } from '@/lib/api';
import type {
  VacancyFeedbackDetail,
  VacancyFeedbackDetailApiResponse,
  VacancyFeedbackFilters,
  VacancyFeedbackListApiResponse,
  VacancyFeedbackUpdatePayload,
} from '@/types/features/vacanciesFeedback';

import type { AppDispatch, RootState } from '../store';
import {
  vacancyFeedbackDetailFetch,
  vacancyFeedbackDetailFetched,
  vacancyFeedbackDetailFetchError,
  vacancyFeedbackListFetch,
  vacancyFeedbackListFetched,
  vacancyFeedbackListFetchError,
  vacancyFeedbackUpdate,
  vacancyFeedbackUpdated,
  vacancyFeedbackUpdateError,
} from './vacanciesFeedbackSlice';

export interface FetchVacancyFeedbackListParams {
  page?: number;
  filters?: Partial<VacancyFeedbackFilters>;
}

const buildListQuery = (page: number, filters: VacancyFeedbackFilters): string => {
  const query = new URLSearchParams({
    page: String(page),
    sort: 'createdAt',
    order: 'desc',
  });

  if (filters.search.trim()) {
    query.set('search', filters.search.trim());
  }
  if (filters.status) {
    query.set('status', filters.status);
  }
  if (filters.vacancyId.trim()) {
    query.set('vacancyId', filters.vacancyId.trim());
  }
  if (filters.dateFrom) {
    query.set('dateFrom', filters.dateFrom);
  }
  if (filters.dateTo) {
    query.set('dateTo', filters.dateTo);
  }

  return query.toString();
};

export const fetchVacancyFeedbackList = (params: FetchVacancyFeedbackListParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(vacancyFeedbackListFetch());

      const state = getState().vacanciesFeedback;
      const page = params.page ?? state.page ?? 1;
      const filters = { ...state.filters, ...params.filters };
      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<VacancyFeedbackListApiResponse>(
        `/spa/api/external-api/vacancy-applications?${buildListQuery(page, filters)}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(vacancyFeedbackListFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      dispatch(
        vacancyFeedbackListFetchError(
          e instanceof Error ? e.message : 'An unknown error occurred',
        ),
      );
      throw e;
    }
  };

export const fetchVacancyFeedbackDetail = (feedbackId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(vacancyFeedbackDetailFetch());
      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<VacancyFeedbackDetailApiResponse>(
        `/spa/api/external-api/vacancy-applications/${feedbackId}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(vacancyFeedbackDetailFetched(responseData.data));
      return responseData.data;
    } catch (e: unknown) {
      dispatch(
        vacancyFeedbackDetailFetchError(
          e instanceof Error ? e.message : 'An unknown error occurred',
        ),
      );
      throw e;
    }
  };

export const updateVacancyFeedback = (
  feedbackId: number,
  payload: VacancyFeedbackUpdatePayload,
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<VacancyFeedbackDetail> => {
    dispatch(vacancyFeedbackUpdate());

    try {
      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<VacancyFeedbackDetailApiResponse>(
        `/spa/api/external-api/vacancy-applications/${feedbackId}`,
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

      dispatch(vacancyFeedbackUpdated(responseData.data));
      return responseData.data;
    } catch (e: unknown) {
      dispatch(
        vacancyFeedbackUpdateError(
          e instanceof Error ? e.message : 'An unknown error occurred',
        ),
      );
      throw e;
    }
  };
