import { apiFetch } from '@/lib/api';
import type { AnalyticsOverviewApiResponse } from '@/types/features/analytics';
import type { AnalyticsClientsDepartmentReportsApiResponse } from '@/types/features/analyticsClientsDepartment';
import type { AppDispatch, RootState } from '../store';
import {
  clientsDepartmentDashboardDataFetch,
  clientsDepartmentDashboardDataFetched,
  clientsDepartmentDashboardDataFetchError,
  clientsDepartmentOverviewFetch,
  clientsDepartmentOverviewFetched,
  clientsDepartmentOverviewFetchError,
} from './analyticsClientsDepartmentSlice';

interface ClientsDepartmentDashboardParams {
  limit?: number;
  offset?: number;
}

export const fetchClientsDepartmentDashboardData = (params: ClientsDepartmentDashboardParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(clientsDepartmentDashboardDataFetch());

      const accessToken = getState().auth.accessToken;
      const query = new URLSearchParams();

      if (params.limit !== undefined) {
        query.set('limit', String(params.limit));
      }
      if (params.offset !== undefined) {
        query.set('offset', String(params.offset));
      }

      const qs = query.toString();
      const responseData = await apiFetch<AnalyticsClientsDepartmentReportsApiResponse>(
        `/spa/api/analytics/clients-department/reports${qs ? `?${qs}` : ''}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(clientsDepartmentDashboardDataFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      if (e instanceof Error) {
        dispatch(clientsDepartmentDashboardDataFetchError(e.message));
      } else {
        dispatch(clientsDepartmentDashboardDataFetchError('An unknown error occurred'));
      }
      throw e;
    }
  };

export const fetchClientsDepartmentOverview = () =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(clientsDepartmentOverviewFetch());

      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<AnalyticsOverviewApiResponse>(
        '/spa/api/analytics/clients-department/overview',
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(clientsDepartmentOverviewFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      if (e instanceof Error) {
        dispatch(clientsDepartmentOverviewFetchError(e.message));
      } else {
        dispatch(clientsDepartmentOverviewFetchError('An unknown error occurred'));
      }
      throw e;
    }
  };
