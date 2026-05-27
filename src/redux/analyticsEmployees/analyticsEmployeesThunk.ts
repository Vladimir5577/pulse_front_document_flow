import { apiFetch } from '@/lib/api';
import type { AnalyticsHrReportsApiResponse } from '@/types/features/analyticsEmployees';
import type { AppDispatch, RootState } from '../store';
import {
  employeesDashboardDataFetch,
  employeesDashboardDataFetched,
  employeesDashboardDataFetchError,
} from './analyticsEmployeesSlice';

interface EmployeesDashboardParams {
  orgId?: number;
}

const DEFAULT_ORG_ID = 0;

export const fetchEmployeesDashboardData = (params: EmployeesDashboardParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(employeesDashboardDataFetch());

      const orgId = params.orgId ?? DEFAULT_ORG_ID;
      const accessToken = getState().auth.accessToken;
      const query = new URLSearchParams({
        org_id: String(orgId),
      });

      const responseData = await apiFetch<AnalyticsHrReportsApiResponse>(
        `/spa/api/analytics/hr/reports?${query.toString()}`,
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
