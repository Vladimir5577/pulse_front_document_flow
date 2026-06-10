import { apiFetch } from '@/lib/api';
import type {
  AnalyticsTkoCustomPeriodApiResponse,
  AnalyticsTkoSummaryApiResponse,
  AnalyticsTkoWeekApiResponse,
  AnalyticsTkoWeekPolygonsApiResponse,
} from '@/types/features/analyticsTko';
import type { AppDispatch, RootState } from '../store';
import {
  tkoWeekDataFetch, tkoWeekDataFetched, tkoWeekDataFetchError,
  tkoWeekPolygonsDataFetch, tkoWeekPolygonsDataFetched, tkoWeekPolygonsDataFetchError,
  tkoCustomPeriodDataFetch, tkoCustomPeriodDataFetched, tkoCustomPeriodDataFetchError,
  tkoDashboardDataFetch, tkoDashboardDataFetched, tkoDashboardDataFetchError
} from './analyticsTkoSlice';

interface DashboardDataParams {
  limit?: number;
  offset?: number;
}

export const fetchDashboardData = (params: DashboardDataParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(tkoDashboardDataFetch());

      const accessToken = getState().auth.accessToken;
      const query = new URLSearchParams();

      if (params.limit !== undefined) {
        query.set('limit', String(params.limit));
      }
      if (params.offset !== undefined) {
        query.set('offset', String(params.offset));
      }

      const qs = query.toString();
      const responseData = await apiFetch<AnalyticsTkoSummaryApiResponse>(
        `/spa/api/analytics/tko/summary${qs ? `?${qs}` : ''}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(tkoDashboardDataFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      if (e instanceof Error) {
        dispatch(tkoDashboardDataFetchError(e.message));
      } else {
        dispatch(tkoDashboardDataFetchError('An unknown error occurred'));
      }
      throw e;
    }
  };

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

export interface FetchTkoWeekPolygonsParams {
  week?: string;
}

export const fetchTkoWeekPolygonsData = (params: FetchTkoWeekPolygonsParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(tkoWeekPolygonsDataFetch());

      const accessToken = getState().auth.accessToken;
      const query = new URLSearchParams();

      if (params.week) {
        query.set('week', params.week);
      }

      const qs = query.toString();
      const responseData = await apiFetch<AnalyticsTkoWeekPolygonsApiResponse>(
        `/spa/api/analytics/tko/week${qs ? `?${qs}` : ''}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(tkoWeekPolygonsDataFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      if (e instanceof Error) {
        dispatch(tkoWeekPolygonsDataFetchError(e.message));
      } else {
        dispatch(tkoWeekPolygonsDataFetchError('An unknown error occurred'));
      }
      throw e;
    }
  };

export interface FetchTkoCustomPeriodParams {
  polygonId?: number;
  startDate: string;
  endDate: string;
}

export const fetchTkoCustomPeriodData = (params: FetchTkoCustomPeriodParams) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(tkoCustomPeriodDataFetch());

      const accessToken = getState().auth.accessToken;
      const query = new URLSearchParams();

      query.set('startDate', params.startDate);
      query.set('endDate', params.endDate);

      if (params.polygonId !== undefined && params.polygonId > 0) {
        query.set('polygon_id', String(params.polygonId));
      }

      const qs = query.toString();
      const responseData = await apiFetch<AnalyticsTkoCustomPeriodApiResponse>(
        `/spa/api/analytics/tko-custom-period${qs ? `?${qs}` : ''}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(tkoCustomPeriodDataFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      if (e instanceof Error) {
        dispatch(tkoCustomPeriodDataFetchError(e.message));
      } else {
        dispatch(tkoCustomPeriodDataFetchError('An unknown error occurred'));
      }
      throw e;
    }
  };
