import { TKO_VEHICLES_API } from '@/features/Tko/constants';
import { apiFetch } from '@/lib/api';
import type {
  TkoVehicleAttachment,
  TkoVehicleAttachmentApiResponse,
  TkoVehicleAttachmentContext,
  TkoVehicleDetail,
  TkoVehicleDetailApiResponse,
  TkoVehicleFilters,
  TkoVehicleListApiResponse,
  TkoVehicleWritePayload,
} from '@/types/features/tkoVehicles';

import type { AppDispatch, RootState } from '../store';
import {
  tkoVehicleAttachmentAdded,
  tkoVehicleAttachmentRemoved,
  tkoVehicleDeleted,
  tkoVehicleDetailFetch,
  tkoVehicleDetailFetched,
  tkoVehicleDetailFetchError,
  tkoVehicleListFetch,
  tkoVehicleListFetched,
  tkoVehicleListFetchError,
  tkoVehicleSave,
  tkoVehicleSaved,
  tkoVehicleSaveError,
} from './tkoVehiclesSlice';

export interface FetchTkoVehicleListParams {
  page?: number;
  filters?: Partial<TkoVehicleFilters>;
}

const buildListQuery = (page: number, filters: TkoVehicleFilters): string => {
  const query = new URLSearchParams({
    page: String(page),
  });

  if (filters.organizationId) {
    query.set('organization_id', filters.organizationId);
  }
  if (filters.status) {
    query.set('status', filters.status);
  }

  return query.toString();
};

function authHeaders(accessToken: string | null): HeadersInit {
  return { Authorization: `Bearer ${accessToken}` };
}

export const fetchTkoVehicleList = (params: FetchTkoVehicleListParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(tkoVehicleListFetch());

      const state = getState().tkoVehicles;
      const page = params.page ?? state.page ?? 1;
      const filters = { ...state.filters, ...params.filters };
      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<TkoVehicleListApiResponse>(
        `${TKO_VEHICLES_API}?${buildListQuery(page, filters)}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(accessToken),
        },
      );

      dispatch(tkoVehicleListFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      dispatch(
        tkoVehicleListFetchError(
          e instanceof Error ? e.message : 'An unknown error occurred',
        ),
      );
      throw e;
    }
  };

export const fetchTkoVehicleDetail = (vehicleId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(tkoVehicleDetailFetch());
      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<TkoVehicleDetailApiResponse>(
        `${TKO_VEHICLES_API}/${vehicleId}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(accessToken),
        },
      );

      dispatch(tkoVehicleDetailFetched(responseData.data));
      return responseData.data;
    } catch (e: unknown) {
      dispatch(
        tkoVehicleDetailFetchError(
          e instanceof Error ? e.message : 'An unknown error occurred',
        ),
      );
      throw e;
    }
  };

export const createTkoVehicle = (payload: TkoVehicleWritePayload) =>
  async (
    dispatch: AppDispatch,
    getState: () => RootState,
  ): Promise<TkoVehicleDetail> => {
    dispatch(tkoVehicleSave());

    try {
      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<TkoVehicleDetailApiResponse>(
        TKO_VEHICLES_API,
        {
          method: 'POST',
          credentials: 'include',
          headers: {
            ...authHeaders(accessToken),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        },
      );

      dispatch(tkoVehicleSaved(responseData.data));
      return responseData.data;
    } catch (e: unknown) {
      dispatch(
        tkoVehicleSaveError(
          e instanceof Error ? e.message : 'An unknown error occurred',
        ),
      );
      throw e;
    }
  };

export const updateTkoVehicle = (
  vehicleId: number,
  payload: Partial<TkoVehicleWritePayload>,
) =>
  async (
    dispatch: AppDispatch,
    getState: () => RootState,
  ): Promise<TkoVehicleDetail> => {
    dispatch(tkoVehicleSave());

    try {
      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<TkoVehicleDetailApiResponse>(
        `${TKO_VEHICLES_API}/${vehicleId}`,
        {
          method: 'PATCH',
          credentials: 'include',
          headers: {
            ...authHeaders(accessToken),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        },
      );

      dispatch(tkoVehicleSaved(responseData.data));
      return responseData.data;
    } catch (e: unknown) {
      dispatch(
        tkoVehicleSaveError(
          e instanceof Error ? e.message : 'An unknown error occurred',
        ),
      );
      throw e;
    }
  };

export const deleteTkoVehicle = (vehicleId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const accessToken = getState().auth.accessToken;

    await apiFetch<{ success: boolean }>(`${TKO_VEHICLES_API}/${vehicleId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(accessToken),
    });

    dispatch(tkoVehicleDeleted(vehicleId));
  };

export const uploadTkoVehicleAttachment = (
  vehicleId: number,
  file: File,
  context: TkoVehicleAttachmentContext,
) =>
  async (
    dispatch: AppDispatch,
    getState: () => RootState,
  ): Promise<TkoVehicleAttachment> => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('context', context);

    const accessToken = getState().auth.accessToken;
    const responseData = await apiFetch<TkoVehicleAttachmentApiResponse>(
      `${TKO_VEHICLES_API}/${vehicleId}/attachments`,
      {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(accessToken),
        body: formData,
      },
    );

    dispatch(
      tkoVehicleAttachmentAdded({
        vehicleId,
        attachment: responseData.data,
      }),
    );
    return responseData.data;
  };

export const deleteTkoVehicleAttachment = (
  vehicleId: number,
  attachmentId: number,
  context: TkoVehicleAttachmentContext,
) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const accessToken = getState().auth.accessToken;

    await apiFetch<{ success: boolean }>(
      `${TKO_VEHICLES_API}/${vehicleId}/attachments/${attachmentId}`,
      {
        method: 'DELETE',
        credentials: 'include',
        headers: authHeaders(accessToken),
      },
    );

    dispatch(
      tkoVehicleAttachmentRemoved({ vehicleId, attachmentId, context }),
    );
  };

export function tkoVehicleAttachmentDownloadUrl(
  vehicleId: number,
  attachmentId: number,
): string {
  return `${TKO_VEHICLES_API}/${vehicleId}/attachments/${attachmentId}/download`;
}
