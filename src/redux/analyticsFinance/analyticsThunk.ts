import { apiFetch } from '@/lib/api';
import type {
  AnalyticsOverviewApiResponse,
  FinanceReportsApiResponse,
} from '@/types/features/analytics';
import type { AppDispatch, RootState } from '../store';
import {
  dashboardDataFetch,
  dashboardDataFetched,
  dashboardDataFetchError,
  financeOverviewFetch,
  financeOverviewFetched,
  financeOverviewFetchError,
} from './analyticsSlice';

interface DashboardDataParams {
  limit?: number;
  offset?: number;
}

export const fetchDashboardData = (params: DashboardDataParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(dashboardDataFetch());

      const accessToken = getState().auth.accessToken;
      const query = new URLSearchParams();

      if (params.limit !== undefined) {
        query.set('limit', String(params.limit));
      }
      if (params.offset !== undefined) {
        query.set('offset', String(params.offset));
      }

      const qs = query.toString();
      const responseData = await apiFetch<FinanceReportsApiResponse>(
        `/spa/api/analytics/finance/reports${qs ? `?${qs}` : ''}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(dashboardDataFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      if (e instanceof Error) {
        dispatch(dashboardDataFetchError(e.message));
      } else {
        dispatch(dashboardDataFetchError('An unknown error occurred'));
      }
      throw e;
    }
  };

export const fetchFinanceOverview = () =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(financeOverviewFetch());

      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<AnalyticsOverviewApiResponse>(
        '/spa/api/analytics/finance/overview',
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(financeOverviewFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      if (e instanceof Error) {
        dispatch(financeOverviewFetchError(e.message));
      } else {
        dispatch(financeOverviewFetchError('An unknown error occurred'));
      }
      throw e;
    }
  };
