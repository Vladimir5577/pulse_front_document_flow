import { apiFetch } from '@/lib/api';
import type { AnalyticsCitizenAppealsDashboardApiData } from '@/types/features/analyticsAppeals';
import type { AppDispatch, RootState } from '../store';
import {
  appealsDashboardDataFetch,
  appealsDashboardDataFetched,
  appealsDashboardDataFetchError,
} from './analyticsAppealsSlice';

interface AppealsDashboardParams {
  orgId?: number;
  scale?: string;
}

const DEFAULT_ORG_ID = 0;
const DEFAULT_SCALE = 'week';

export const fetchAppealsDashboardData = (params: AppealsDashboardParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(appealsDashboardDataFetch());

      const orgId = params.orgId ?? DEFAULT_ORG_ID;
      const scale = params.scale ?? DEFAULT_SCALE;
      const accessToken = getState().auth.accessToken;
      const query = new URLSearchParams({
        org_id: String(orgId),
        scale,
      });

      const responseData = await apiFetch<AnalyticsCitizenAppealsDashboardApiData>(
        `/spa/api/analytics/citizen-appeals/dashboard/data?${query.toString()}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(appealsDashboardDataFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      if (e instanceof Error) {
        dispatch(appealsDashboardDataFetchError(e.message));
      } else {
        dispatch(appealsDashboardDataFetchError('An unknown error occurred'));
      }
      throw e;
    }
  };
