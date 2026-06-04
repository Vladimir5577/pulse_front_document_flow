import { apiFetch } from '@/lib/api';
import type { AnalyticsTkoWeekApiResponse } from '@/types/features/analyticsTko';
import type { AppDispatch, RootState } from '../store';
import { tkoWeekDataFetch, tkoWeekDataFetched, tkoWeekDataFetchError } from './analyticsTkoSlice';

export interface FetchTkoWeekParams {
  polygonId?: number;
  week?: string;
}

export const fetchTkoWeekData = (params: FetchTkoWeekParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(tkoWeekDataFetch());

      const accessToken = getState().auth.accessToken;
      const query = new URLSearchParams();

      if (params.polygonId !== undefined && params.polygonId > 0) {
        query.set('polygon_id', String(params.polygonId));
      }
      if (params.week) {
        query.set('week', params.week);
      }

      const qs = query.toString();
      const responseData = await apiFetch<AnalyticsTkoWeekApiResponse>(
        `/spa/api/analytics/tko${qs ? `?${qs}` : ''}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(tkoWeekDataFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      if (e instanceof Error) {
        dispatch(tkoWeekDataFetchError(e.message));
      } else {
        dispatch(tkoWeekDataFetchError('An unknown error occurred'));
      }
      throw e;
    }
  };
