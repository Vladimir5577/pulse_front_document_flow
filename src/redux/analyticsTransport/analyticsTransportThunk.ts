import { apiFetch } from '@/lib/api';
import type { AnalyticsOverviewApiResponse } from '@/types/features/analytics';
import type { AnalyticsTransportReportsApiResponse } from '@/types/features/analyticsTransport';
import type { AppDispatch, RootState } from '../store';
import {
  transportDashboardDataFetch,
  transportDashboardDataFetched,
  transportDashboardDataFetchError,
  transportOverviewFetch,
  transportOverviewFetched,
  transportOverviewFetchError,
} from './analyticsTransportSlice';

interface TransportDashboardParams {
  limit?: number;
  offset?: number;
}

export const fetchTransportDashboardData = (params: TransportDashboardParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(transportDashboardDataFetch());

      const accessToken = getState().auth.accessToken;
      const query = new URLSearchParams();

      if (params.limit !== undefined) {
        query.set('limit', String(params.limit));
      }
      if (params.offset !== undefined) {
        query.set('offset', String(params.offset));
      }

      const qs = query.toString();
      const responseData = await apiFetch<AnalyticsTransportReportsApiResponse>(
        `/spa/api/analytics/mechanics/reports${qs ? `?${qs}` : ''}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(transportDashboardDataFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      if (e instanceof Error) {
        dispatch(transportDashboardDataFetchError(e.message));
      } else {
        dispatch(transportDashboardDataFetchError('An unknown error occurred'));
      }
      throw e;
    }
  };

export const fetchTransportOverview = () =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(transportOverviewFetch());

      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<AnalyticsOverviewApiResponse>(
        '/spa/api/analytics/mechanics/overview',
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(transportOverviewFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      if (e instanceof Error) {
        dispatch(transportOverviewFetchError(e.message));
      } else {
        dispatch(transportOverviewFetchError('An unknown error occurred'));
      }
      throw e;
    }
  };
