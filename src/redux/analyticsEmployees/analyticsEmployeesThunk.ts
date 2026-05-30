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
  scale?: string;
  limit?: number;
  offset?: number;
}

const DEFAULT_ORG_ID = 20;
const DEFAULT_SCALE = 'week';

export const fetchEmployeesDashboardData = (params: EmployeesDashboardParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(employeesDashboardDataFetch());

      const orgId = params.orgId ?? DEFAULT_ORG_ID;
      const scale = params.scale ?? DEFAULT_SCALE;
      const accessToken = getState().auth.accessToken;
      const query = new URLSearchParams({
        org_id: String(orgId),
        scale,
      });

      if (params.limit !== undefined) {
        query.set('limit', String(params.limit));
      }
      if (params.offset !== undefined) {
        query.set('offset', String(params.offset));
      }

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
