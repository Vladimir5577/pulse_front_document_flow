import { apiFetch } from '@/lib/api';
import type { AnalyticsOverviewApiResponse } from '@/types/features/analytics';
import type { AnalyticsHrReportsApiResponse } from '@/types/features/analyticsEmployees';
import type { AppDispatch, RootState } from '../store';
import {
  employeesDashboardDataFetch,
  employeesDashboardDataFetched,
  employeesDashboardDataFetchError,
  employeesOverviewFetch,
  employeesOverviewFetched,
  employeesOverviewFetchError,
} from './analyticsEmployeesSlice';

interface EmployeesDashboardParams {
  limit?: number;
  offset?: number;
}

export const fetchEmployeesDashboardData = (params: EmployeesDashboardParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(employeesDashboardDataFetch());

      const accessToken = getState().auth.accessToken;
      const query = new URLSearchParams();

      if (params.limit !== undefined) {
        query.set('limit', String(params.limit));
      }
      if (params.offset !== undefined) {
        query.set('offset', String(params.offset));
      }

      const qs = query.toString();
      const responseData = await apiFetch<AnalyticsHrReportsApiResponse>(
        `/spa/api/analytics/hr/reports${qs ? `?${qs}` : ''}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(employeesDashboardDataFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      if (e instanceof Error) {
        dispatch(employeesDashboardDataFetchError(e.message));
      } else {
        dispatch(employeesDashboardDataFetchError('An unknown error occurred'));
      }
      throw e;
    }
  };

export const fetchEmployeesOverview = () =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(employeesOverviewFetch());

      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<AnalyticsOverviewApiResponse>(
        '/spa/api/analytics/hr/overview',
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(employeesOverviewFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      if (e instanceof Error) {
        dispatch(employeesOverviewFetchError(e.message));
      } else {
        dispatch(employeesOverviewFetchError('An unknown error occurred'));
      }
      throw e;
    }
  };
