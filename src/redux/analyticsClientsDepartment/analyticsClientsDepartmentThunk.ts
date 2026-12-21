import { apiFetch } from '@/lib/api';
import type { AnalyticsClientsDepartmentReportsApiResponse } from '@/types/features/analyticsClientsDepartment';
import type { AppDispatch, RootState } from '../store';
import {
  clientsDepartmentDashboardDataFetch,
  clientsDepartmentDashboardDataFetched,
  clientsDepartmentDashboardDataFetchError,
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
