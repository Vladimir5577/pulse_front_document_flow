import { apiFetch } from '@/lib/api';
import type { AnalyticsSummaryApiResponse } from '@/types/features/analyticsSummary';
import type { AppDispatch, RootState } from '../store';
import {
  summaryDashboardDataFetch,
  summaryDashboardDataFetched,
  summaryDashboardDataFetchError,
} from './analyticsSummarySlice';

interface SummaryDashboardParams {
  orgId?: number;
  scale?: string;
  limit?: number;
  offset?: number;
}

const DEFAULT_ORG_ID = 20;
const DEFAULT_SCALE = 'week';
const DEFAULT_LIMIT = 1;
const DEFAULT_OFFSET = 0;

export const fetchSummaryDashboardData = (params: SummaryDashboardParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(summaryDashboardDataFetch());

      const orgId = params.orgId ?? DEFAULT_ORG_ID;
      const scale = params.scale ?? DEFAULT_SCALE;
      const limit = params.limit ?? DEFAULT_LIMIT;
      const offset = params.offset ?? DEFAULT_OFFSET;
      const accessToken = getState().auth.accessToken;
      const query = new URLSearchParams({
        org_id: String(orgId),
        scale,
        limit: String(limit),
        offset: String(offset),
      });

      const responseData = await apiFetch<AnalyticsSummaryApiResponse>(
        `/spa/api/analytics/hr/reports?${query.toString()}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(summaryDashboardDataFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      if (e instanceof Error) {
        dispatch(summaryDashboardDataFetchError(e.message));
      } else {
        dispatch(summaryDashboardDataFetchError('An unknown error occurred'));
      }
      throw e;
    }
  };
