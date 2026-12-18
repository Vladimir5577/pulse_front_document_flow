import { apiFetch } from '@/lib/api';
import type { AnalyticsCitizenAppealsReportsApiResponse } from '@/types/features/analyticsAppeals';
import type { AppDispatch, RootState } from '../store';
import {
  appealsDashboardDataFetch,
  appealsDashboardDataFetched,
  appealsDashboardDataFetchError,
} from './analyticsAppealsSlice';

interface AppealsDashboardParams {
  limit?: number;
  offset?: number;
}

export const fetchAppealsDashboardData = (params: AppealsDashboardParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(appealsDashboardDataFetch());

      const accessToken = getState().auth.accessToken;
      const query = new URLSearchParams();

      if (params.limit !== undefined) {
        query.set('limit', String(params.limit));
      }
      if (params.offset !== undefined) {
        query.set('offset', String(params.offset));
      }

      const qs = query.toString();
      const responseData = await apiFetch<AnalyticsCitizenAppealsReportsApiResponse>(
        `/spa/api/analytics/citizen-appeals/reports${qs ? `?${qs}` : ''}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(appealsDashboardDataFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      if (e instanceof Error) {
        dispatch(appealsDashboardDataFetchError(e.message));
      } else {
        dispatch(appealsDashboardDataFetchError('An unknown error occurred'));
      }
      throw e;
    }
  };
