import { apiFetch } from '@/lib/api';
import type { AnalyticsTkoWeekPolygonsApiResponse } from '@/types/features/analyticsTko';
import type {
  TkoDayReportResponse,
  TkoPeriodViewResponse,
  TkoSaveWeekPayload,
  TkoSaveWeekResponse,
} from '@/types/features/tkoFill';

import type { AppDispatch, RootState } from '../store';
import {
  fillFetch,
  fillFetched,
  fillFetchError,
  fillSaveEnd,
  fillSaveStart,
  summaryFetch,
  summaryFetched,
  summaryFetchError,
  viewDayFetched,
  viewFetch,
  viewFetchError,
  viewPeriodFetched,
} from './tkoFillSlice';

const TKO_API_PREFIX = '/spa/api/tko/analytics';

function authHeaders(accessToken: string | null): HeadersInit {
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export const fetchTkoFillWeek = (params: { polygonId?: number | null; week?: string } = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(fillFetch());
    try {
      const query = new URLSearchParams();
      if (params.polygonId != null && params.polygonId > 0) {
        query.set('polygon_id', String(params.polygonId));
      }
      if (params.week) {
        query.set('week', params.week);
      }
      const qs = query.toString();
      const data = await apiFetch<TkoDayReportResponse>(
        `${TKO_API_PREFIX}${qs ? `?${qs}` : ''}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(getState().auth.accessToken),
        },
      );
      dispatch(fillFetched(data));
      return data;
    } catch (e: unknown) {
      dispatch(
        fillFetchError(e instanceof Error ? e.message : 'Не удалось загрузить отчёт за неделю'),
      );
      return null;
    }
  };

export const saveTkoFillWeek = (payload: TkoSaveWeekPayload) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(fillSaveStart());
    try {
      return await apiFetch<TkoSaveWeekResponse>(TKO_API_PREFIX, {
        method: 'PUT',
        credentials: 'include',
        headers: {
          ...authHeaders(getState().auth.accessToken),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
    } finally {
      dispatch(fillSaveEnd());
    }
  };

export const fetchTkoViewDays = (params: { polygonId?: number | null; week?: string } = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(viewFetch());
    try {
      const query = new URLSearchParams();
      if (params.polygonId != null && params.polygonId > 0) {
        query.set('polygon_id', String(params.polygonId));
      }
      if (params.week) {
        query.set('week', params.week);
      }
      const qs = query.toString();
      const data = await apiFetch<TkoDayReportResponse>(
        `${TKO_API_PREFIX}${qs ? `?${qs}` : ''}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(getState().auth.accessToken),
        },
      );
      dispatch(viewDayFetched(data));
      return data;
    } catch (e: unknown) {
      dispatch(
        viewFetchError(e instanceof Error ? e.message : 'Не удалось загрузить суточные данные'),
      );
      return null;
    }
  };

export const fetchTkoViewWeeks = (params: { polygonId?: number | null; month?: string } = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(viewFetch());
    try {
      const query = new URLSearchParams();
      if (params.polygonId != null && params.polygonId > 0) {
        query.set('polygon_id', String(params.polygonId));
      }
      if (params.month) {
        query.set('month', params.month);
      }
      const qs = query.toString();
      const data = await apiFetch<TkoPeriodViewResponse>(
        `${TKO_API_PREFIX}/view/weeks${qs ? `?${qs}` : ''}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(getState().auth.accessToken),
        },
      );
      dispatch(viewPeriodFetched(data));
      return data;
    } catch (e: unknown) {
      dispatch(
        viewFetchError(e instanceof Error ? e.message : 'Не удалось загрузить понедельный отчёт'),
      );
      return null;
    }
  };

export const fetchTkoViewMonths = (params: { polygonId?: number | null; year?: string } = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(viewFetch());
    try {
      const query = new URLSearchParams();
      if (params.polygonId != null && params.polygonId > 0) {
        query.set('polygon_id', String(params.polygonId));
      }
      if (params.year) {
        query.set('year', params.year);
      }
      const qs = query.toString();
      const data = await apiFetch<TkoPeriodViewResponse>(
        `${TKO_API_PREFIX}/view/months${qs ? `?${qs}` : ''}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(getState().auth.accessToken),
        },
      );
      dispatch(viewPeriodFetched(data));
      return data;
    } catch (e: unknown) {
      dispatch(
        viewFetchError(e instanceof Error ? e.message : 'Не удалось загрузить помесячный отчёт'),
      );
      return null;
    }
  };

export const fetchTkoSummaryWeek = (params: { week?: string } = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(summaryFetch());
    try {
      const query = new URLSearchParams();
      if (params.week) {
        query.set('week', params.week);
      }
      const qs = query.toString();
      const data = await apiFetch<AnalyticsTkoWeekPolygonsApiResponse>(
        `${TKO_API_PREFIX}/week${qs ? `?${qs}` : ''}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(getState().auth.accessToken),
        },
      );
      dispatch(summaryFetched(data));
      return data;
    } catch (e: unknown) {
      dispatch(
        summaryFetchError(e instanceof Error ? e.message : 'Не удалось загрузить сводку за неделю'),
      );
      return null;
    }
  };
