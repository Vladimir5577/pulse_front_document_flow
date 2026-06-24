import { apiFetch } from '@/lib/api';
import type { AnalyticsClientsDepartmentReportsApiResponse } from '@/types/features/analyticsClientsDepartment';
import type { AppDispatch, RootState } from '../store';
import {
  clientsDepartmentDashboardDataFetch,
  clientsDepartmentDashboardDataFetched,
  clientsDepartmentDashboardDataFetchError,
} from './analyticsClientsDepartmentSlice';

interface ClientsDepartmentDashboardParams {
  orgId?: number;
  scale?: string;
  limit?: number;
  offset?: number;
}

const DEFAULT_ORG_ID = 20;
const DEFAULT_SCALE = 'week';

export const fetchClientsDepartmentDashboardData = (params: ClientsDepartmentDashboardParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(clientsDepartmentDashboardDataFetch());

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

      const responseData = await apiFetch<AnalyticsClientsDepartmentReportsApiResponse>(
        `/spa/api/analytics/clients-department/reports?${query.toString()}`,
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
