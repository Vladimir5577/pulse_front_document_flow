import { apiFetch } from '@/lib/api';
import type { AnalyticsTransportReportsApiResponse } from '@/types/features/analyticsTransport';
import type { AppDispatch, RootState } from '../store';
import {
  transportDashboardDataFetch,
  transportDashboardDataFetched,
  transportDashboardDataFetchError,
} from './analyticsTransportSlice';

interface TransportDashboardParams {
  orgId?: number;
  scale?: string;
  limit?: number;
  offset?: number;
}

const DEFAULT_ORG_ID = 20;
const DEFAULT_SCALE = 'week';

export const fetchTransportDashboardData = (params: TransportDashboardParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(transportDashboardDataFetch());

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

      const responseData = await apiFetch<AnalyticsTransportReportsApiResponse>(
        `/spa/api/analytics/mechanics/reports?${query.toString()}`,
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
