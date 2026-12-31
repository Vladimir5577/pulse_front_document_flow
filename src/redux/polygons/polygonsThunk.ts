import { apiFetch } from '@/lib/api';
import type {
  PolygonActivityFilters,
  PolygonActivityListApiResponse,
  PolygonDetailApiResponse,
  PolygonItem,
  PolygonReorderItem,
  PolygonsListApiResponse,
  PolygonVehicleDetailApiResponse,
  PolygonVehicleFilters,
  PolygonVehiclesImportResult,
  PolygonVehiclesListApiResponse,
  PolygonVehicleWritePayload,
  PolygonWeighingDetailApiResponse,
  PolygonWeighingFilters,
  PolygonWeighingsListApiResponse,
  PolygonWeighingUpdatePayload,
  PolygonWritePayload,
  TkoOrganizationDetailApiResponse,
  TkoOrganizationsListApiResponse,
  TkoOrganizationWritePayload,
} from '@/types/features/polygons';

import type { AppDispatch, RootState } from '../store';
import {
  activityFetch,
  activityFetched,
  activityFetchError,
  organizationSaveEnd,
  organizationSaveStart,
  organizationsFetch,
  organizationsFetched,
  organizationsFetchError,
  polygonSaveEnd,
  polygonSaveStart,
  polygonsFetch,
  polygonsFetched,
  polygonsFetchError,
  polygonsReordered,
  vehiclesFetch,
  vehiclesFetched,
  vehiclesFetchError,
  vehicleSaveEnd,
  vehicleSaveStart,
  weighingsFetch,
  weighingsFetched,
  weighingsFetchError,
} from './polygonsSlice';

const POLYGONS_API_PREFIX = '/spa/api/tko/polygons';

function authHeaders(accessToken: string | null): HeadersInit {
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export const fetchPolygons = () => async (dispatch: AppDispatch, getState: () => RootState) => {
  dispatch(polygonsFetch());
  try {
    const data = await apiFetch<PolygonsListApiResponse>(POLYGONS_API_PREFIX, {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken),
    });
    dispatch(
      polygonsFetched({
        items: data.items,
        weighGatePassword: data.weigh_gate_password ?? '',
      }),
    );
    return data;
  } catch (e: unknown) {
    dispatch(
      polygonsFetchError(e instanceof Error ? e.message : 'Не удалось загрузить полигоны'),
    );
    return null;
  }
};

export const savePolygon = (
  id: number | null,
  payload: PolygonWritePayload,
) => async (dispatch: AppDispatch, getState: () => RootState) => {
  dispatch(polygonSaveStart());
  try {
    const endpoint =
      id === null ? POLYGONS_API_PREFIX : `${POLYGONS_API_PREFIX}/${id}`;
    const res = await apiFetch<PolygonDetailApiResponse>(endpoint, {
      method: id === null ? 'POST' : 'PATCH',
      credentials: 'include',
      headers: {
        ...authHeaders(getState().auth.accessToken),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    return res.data;
  } finally {
    dispatch(polygonSaveEnd());
  }
};

export const reorderPolygons = (orderedPolygons: PolygonItem[]) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const order: PolygonReorderItem[] = orderedPolygons.map((item, idx) => ({
      id: item.id,
      position: idx + 1,
    }));
    const optimistic = orderedPolygons.map((item, idx) => ({
      ...item,
      sort_order: idx + 1,
    }));
    dispatch(polygonsReordered(optimistic));

    try {
      await apiFetch<{ ok: boolean }>(`${POLYGONS_API_PREFIX}/reorder`, {
        method: 'PUT',
        credentials: 'include',
        headers: {
          ...authHeaders(getState().auth.accessToken),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ order }),
      });
    } catch (e: unknown) {
      void dispatch(fetchPolygons());
      throw e;
    }
  };

export const fetchPolygonActivity = (params: {
  page: number;
  pageSize?: number;
  filters: PolygonActivityFilters;
}) => async (dispatch: AppDispatch, getState: () => RootState) => {
  dispatch(activityFetch());
  try {
    const query = new URLSearchParams({
      page: String(params.page),
      page_size: String(params.pageSize ?? 25),
    });
    if (params.filters.polygonId) query.set('polygon_id', params.filters.polygonId);
    if (params.filters.scaleStatus) query.set('scale_status', params.filters.scaleStatus);
    if (params.filters.cameraStatus) query.set('camera_status', params.filters.cameraStatus);
    if (params.filters.dateFrom) query.set('date_from', params.filters.dateFrom);
    if (params.filters.dateTo) query.set('date_to', params.filters.dateTo);

    const data = await apiFetch<PolygonActivityListApiResponse>(
      `${POLYGONS_API_PREFIX}/activity?${query.toString()}`,
      {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(getState().auth.accessToken),
      },
    );
    dispatch(activityFetched(data));
    return data;
  } catch (e: unknown) {
    dispatch(
      activityFetchError(
        e instanceof Error ? e.message : 'Не удалось загрузить активность полигонов',
      ),
    );
    return null;
  }
};

export const fetchPolygonWeighings = (params: {
  page: number;
  pageSize?: number;
  filters: PolygonWeighingFilters;
}) => async (dispatch: AppDispatch, getState: () => RootState) => {
  dispatch(weighingsFetch());
  try {
    const query = new URLSearchParams({
      page: String(params.page),
      page_size: String(params.pageSize ?? 25),
    });
    if (params.filters.polygonId) query.set('polygon_id', params.filters.polygonId);
    if (params.filters.dateFrom) query.set('date_from', params.filters.dateFrom);
    if (params.filters.dateTo) query.set('date_to', params.filters.dateTo);
    if (params.filters.plate.trim()) query.set('plate', params.filters.plate.trim());
    if (params.filters.hasVehicle) query.set('has_vehicle', params.filters.hasVehicle);

    const data = await apiFetch<PolygonWeighingsListApiResponse>(
      `${POLYGONS_API_PREFIX}/weighings?${query.toString()}`,
      {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(getState().auth.accessToken),
      },
    );
    dispatch(weighingsFetched(data));
    return data;
  } catch (e: unknown) {
    dispatch(
      weighingsFetchError(e instanceof Error ? e.message : 'Не удалось загрузить взвешивания'),
    );
    return null;
  }
};

export const updatePolygonWeighing = (id: number, payload: PolygonWeighingUpdatePayload) =>
  async (_dispatch: AppDispatch, getState: () => RootState) => {
    const res = await apiFetch<PolygonWeighingDetailApiResponse>(
      `${POLYGONS_API_PREFIX}/weighings/${id}`,
      {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          ...authHeaders(getState().auth.accessToken),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      },
    );
    return res.data;
  };

export const deletePolygonWeighing = (id: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState) => {
    await apiFetch<void>(`${POLYGONS_API_PREFIX}/weighings/${id}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken),
    });
  };

export const fetchPolygonVehicles = (params: {
  page: number;
  pageSize?: number;
  filters: PolygonVehicleFilters;
}) => async (dispatch: AppDispatch, getState: () => RootState) => {
  dispatch(vehiclesFetch());
  try {
    const query = new URLSearchParams({
      page: String(params.page),
      page_size: String(params.pageSize ?? 25),
    });
    if (params.filters.polygonId) query.set('polygon_id', params.filters.polygonId);
    if (params.filters.organizationId) query.set('organization_id', params.filters.organizationId);
    if (params.filters.status) query.set('status', params.filters.status);
    if (params.filters.search.trim()) query.set('search', params.filters.search.trim());

    const data = await apiFetch<PolygonVehiclesListApiResponse>(
      `${POLYGONS_API_PREFIX}/vehicles?${query.toString()}`,
      {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(getState().auth.accessToken),
      },
    );
    dispatch(vehiclesFetched(data));
    return data;
  } catch (e: unknown) {
    dispatch(
      vehiclesFetchError(e instanceof Error ? e.message : 'Не удалось загрузить список ТС'),
    );
    return null;
  }
};

export const fetchPolygonVehicle = (id: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState) => {
    const res = await apiFetch<PolygonVehicleDetailApiResponse>(
      `${POLYGONS_API_PREFIX}/vehicles/${id}`,
      {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(getState().auth.accessToken),
      },
    );
    return res.data;
  };

export const savePolygonVehicle = (
  id: number | null,
  payload: PolygonVehicleWritePayload,
) => async (dispatch: AppDispatch, getState: () => RootState) => {
  dispatch(vehicleSaveStart());
  try {
    const endpoint =
      id === null
        ? `${POLYGONS_API_PREFIX}/vehicles`
        : `${POLYGONS_API_PREFIX}/vehicles/${id}`;
    const res = await apiFetch<PolygonVehicleDetailApiResponse>(endpoint, {
      method: id === null ? 'POST' : 'PATCH',
      credentials: 'include',
      headers: {
        ...authHeaders(getState().auth.accessToken),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    return res.data;
  } finally {
    dispatch(vehicleSaveEnd());
  }
};

export const deletePolygonVehicle = (id: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState) => {
    await apiFetch<void>(`${POLYGONS_API_PREFIX}/vehicles/${id}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken),
    });
  };

export const importPolygonVehicles = (payload: {
  plates: string[];
  polygon_ids: number[];
}) => async (dispatch: AppDispatch, getState: () => RootState) => {
  dispatch(vehicleSaveStart());
  try {
    return await apiFetch<PolygonVehiclesImportResult>(`${POLYGONS_API_PREFIX}/vehicles/import`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        ...authHeaders(getState().auth.accessToken),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  } finally {
    dispatch(vehicleSaveEnd());
  }
};

export const fetchPolygonOrganizations = () =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(organizationsFetch());
    try {
      const data = await apiFetch<TkoOrganizationsListApiResponse>(
        `${POLYGONS_API_PREFIX}/organizations`,
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(getState().auth.accessToken),
        },
      );
      dispatch(organizationsFetched(data.items));
      return data.items;
    } catch (e: unknown) {
      dispatch(
        organizationsFetchError(
          e instanceof Error ? e.message : 'Не удалось загрузить организации',
        ),
      );
      return null;
    }
  };

export const savePolygonOrganization = (
  id: number | null,
  payload: TkoOrganizationWritePayload,
) => async (dispatch: AppDispatch, getState: () => RootState) => {
  dispatch(organizationSaveStart());
  try {
    const endpoint =
      id === null
        ? `${POLYGONS_API_PREFIX}/organizations`
        : `${POLYGONS_API_PREFIX}/organizations/${id}`;
    const res = await apiFetch<TkoOrganizationDetailApiResponse>(endpoint, {
      method: id === null ? 'POST' : 'PATCH',
      credentials: 'include',
      headers: {
        ...authHeaders(getState().auth.accessToken),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    return res.data;
  } finally {
    dispatch(organizationSaveEnd());
  }
};

export const deletePolygonOrganization = (id: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState) => {
    await apiFetch<void>(`${POLYGONS_API_PREFIX}/organizations/${id}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken),
    });
  };
