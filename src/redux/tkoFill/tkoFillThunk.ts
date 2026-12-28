import { apiFetch } from '@/lib/api';
import type {
  TkoDayReportResponse,
  TkoFilledPolygonsResponse,
  TkoMachineryVehicleDetailResponse,
  TkoMachineryVehiclesListResponse,
  TkoMachineryVehicleWritePayload,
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
  machineryVehicleSaveEnd,
  machineryVehicleSaveStart,
  machineryVehiclesFetch,
  machineryVehiclesFetched,
  machineryVehiclesFetchError,
  weekPolygonCountsFetch,
  weekPolygonCountsFetched,
  weekPolygonCountsFetchError,
} from './tkoFillSlice';

const TKO_API_PREFIX = '/spa/api/tko/analytics';
const TKO_MACHINERY_VEHICLES_API = '/spa/api/tko/machinery-vehicles';

function authHeaders(accessToken: string | null): HeadersInit {
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export const fetchTkoFillWeek = (params: { polygonId?: number | null; week?: string } = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(fillFetch());
    try {
      const query = new URLSearchParams();
      query.set('week_start', 'friday');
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

export const fetchTkoWeekPolygonCounts = (params: { startDate: string; endDate: string }) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(weekPolygonCountsFetch());
    try {
      const query = new URLSearchParams({
        startDate: params.startDate,
        endDate: params.endDate,
      });
      const data = await apiFetch<TkoFilledPolygonsResponse>(
        `${TKO_API_PREFIX}/filled-polygons?${query.toString()}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(getState().auth.accessToken),
          isCustomErrorHandler: true,
        },
      );
      const weeks = Array.isArray(data.weeks) ? data.weeks : [];
      dispatch(weekPolygonCountsFetched(weeks));
      return weeks;
    } catch (e: unknown) {
      dispatch(
        weekPolygonCountsFetchError(
          e instanceof Error ? e.message : 'Не удалось загрузить статистику по неделям',
        ),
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

export const fetchTkoMachineryVehicles = () =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(machineryVehiclesFetch());
    try {
      const data = await apiFetch<TkoMachineryVehiclesListResponse>(
        TKO_MACHINERY_VEHICLES_API,
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(getState().auth.accessToken),
        },
      );
      const items = data.items ?? [];
      dispatch(machineryVehiclesFetched(items));
      return items;
    } catch (e: unknown) {
      dispatch(
        machineryVehiclesFetchError(
          e instanceof Error ? e.message : 'Не удалось загрузить справочник видов техники',
        ),
      );
      return null;
    }
  };

export const saveTkoMachineryVehicle = (
  id: number | null,
  payload: TkoMachineryVehicleWritePayload,
) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(machineryVehicleSaveStart());
    try {
      const url = id === null ? TKO_MACHINERY_VEHICLES_API : `${TKO_MACHINERY_VEHICLES_API}/${id}`;
      return await apiFetch<TkoMachineryVehicleDetailResponse>(url, {
        method: id === null ? 'POST' : 'PATCH',
        credentials: 'include',
        headers: {
          ...authHeaders(getState().auth.accessToken),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
    } finally {
      dispatch(machineryVehicleSaveEnd());
    }
  };

export const deleteTkoMachineryVehicle = (id: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState) => {
    await apiFetch<void>(`${TKO_MACHINERY_VEHICLES_API}/${id}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken),
    });
  };

export const savePolygonDefaultMachinery = (polygonId: number, vehicleIds: number[]) =>
  async (_dispatch: AppDispatch, getState: () => RootState) => {
    await apiFetch<{ ok: boolean }>(`/spa/api/tko/polygons/${polygonId}/default-machinery`, {
      method: 'PUT',
      credentials: 'include',
      headers: {
        ...authHeaders(getState().auth.accessToken),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ vehicle_ids: vehicleIds }),
    });
  };
