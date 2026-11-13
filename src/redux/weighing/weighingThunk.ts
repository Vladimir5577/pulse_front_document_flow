import { createAsyncThunk } from '@reduxjs/toolkit';

import { getWeighingDictionary } from '@/features/Weighting/Dictionaries/dictionarySchema';
import {
  demoDeleteDictionary,
  demoListDictionary,
  demoRestoreDictionary,
  demoSaveDictionary,
} from '@/features/Weighting/Dictionaries/demoRepository';
import { apiFetch } from '@/lib/api';
import type {
  CreateFlowWeighingSessionPayload,
  CreateWeighingPassPayload,
  CreateWeighingSessionPayload,
  WeighingDictionaryListParams,
  WeighingDictionaryListResponse,
  WeighingDictionaryPayload,
  WeighingDictionaryRecord,
  WeighingDictionarySaveParams,
  WeighingMeasurement,
  WeighingMeasurementRecord,
  WeighingPass,
  WeighingPassListResponse,
  WeighingPhoto,
  WeighingSession,
  WeighingSessionListResponse,
} from '@/types/features/weighing';

import type { RootState } from '../store';

const BASE = '/spa/api/weighing/dictionaries';
const SESSIONS = '/spa/api/weighing/sessions';
const PASSES = '/spa/api/weighing/passes';

/**
 * Ð”ÐµÐ¼Ð¾-Ñ€ÐµÐ¶Ð¸Ð¼ Ð´Ð»Ñ ÐºÐ°Ñ€ÐºÐ°ÑÐ° Ð±ÐµÐ· Ð±ÑÐºÐµÐ½Ð´Ð°: NEXT_PUBLIC_WEIGHING_DEMO=1.
 * Ð’ Ð¾Ð±Ñ‹Ñ‡Ð½Ð¾Ð¼ Ñ€ÐµÐ¶Ð¸Ð¼Ðµ Ð²ÑÐµ Ð·Ð°Ð¿Ñ€Ð¾ÑÑ‹ Ð¸Ð´ÑƒÑ‚ Ð² go_weighing_service.
 */
export const isWeighingDemoMode = process.env.NEXT_PUBLIC_WEIGHING_DEMO === '1';

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return 'ÐÐµ ÑƒÐ´Ð°Ð»Ð¾ÑÑŒ Ð²Ñ‹Ð¿Ð¾Ð»Ð½Ð¸Ñ‚ÑŒ Ð·Ð°Ð¿Ñ€Ð¾Ñ';
}

/** ÐŸÐ¾Ñ€Ñ‚Ð°Ð» Ñ…Ñ€Ð°Ð½Ð¸Ñ‚ JWT Ð² Redux; ÑÐµÑ€Ð²Ð¸Ñ Ð²ÐµÑÐ¾Ð²Ð¾Ð¹ Ð¿Ñ€Ð¸Ð½Ð¸Ð¼Ð°ÐµÑ‚ Ñ‚Ð¾Ñ‚ Ð¶Ðµ Ñ‚Ð¾ÐºÐµÐ½. */
function authHeaders(state: RootState): Record<string, string> {
  const token = state.auth.accessToken;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export const fetchWeighingDictionary = createAsyncThunk<
  WeighingDictionaryListResponse,
  WeighingDictionaryListParams,
  { rejectValue: string; state: RootState }
>('weighing/dictionaries/fetch', async (params, { rejectWithValue, getState }) => {
  if (!getWeighingDictionary(params.code)) {
    return rejectWithValue('Ð¡Ð¿Ñ€Ð°Ð²Ð¾Ñ‡Ð½Ð¸Ðº Ð½Ðµ Ð½Ð°Ð¹Ð´ÐµÐ½');
  }

  try {
    if (isWeighingDemoMode) {
      return await demoListDictionary(params);
    }

    const query = new URLSearchParams({
      page: String(params.page),
      pageSize: String(params.pageSize),
    });
    if (params.search.trim()) {
      query.set('search', params.search.trim());
    }
    if (params.includeDeleted) {
      query.set('deleted', '1');
    }

    return await apiFetch<WeighingDictionaryListResponse>(
      `${BASE}/${params.code}?${query.toString()}`,
      {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(getState()),
      },
    );
  } catch (error) {
    return rejectWithValue(errorMessage(error));
  }
});

export const saveWeighingDictionaryItem = createAsyncThunk<
  WeighingDictionaryRecord,
  WeighingDictionarySaveParams,
  { rejectValue: string; state: RootState }
>('weighing/dictionaries/save', async ({ code, id, payload }, { rejectWithValue, getState }) => {
  if (!getWeighingDictionary(code)) {
    return rejectWithValue('Ð¡Ð¿Ñ€Ð°Ð²Ð¾Ñ‡Ð½Ð¸Ðº Ð½Ðµ Ð½Ð°Ð¹Ð´ÐµÐ½');
  }

  try {
    if (isWeighingDemoMode) {
      return await demoSaveDictionary(code, payload, id);
    }

    return await apiFetch<WeighingDictionaryRecord>(
      id ? `${BASE}/${code}/${id}` : `${BASE}/${code}`,
      {
        method: id ? 'PATCH' : 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders(getState()),
        },
        body: JSON.stringify(payload),
      },
    );
  } catch (error) {
    return rejectWithValue(errorMessage(error));
  }
});

export const deleteWeighingDictionaryItem = createAsyncThunk<
  number,
  { code: string; id: number },
  { rejectValue: string; state: RootState }
>('weighing/dictionaries/delete', async ({ code, id }, { rejectWithValue, getState }) => {
  try {
    if (isWeighingDemoMode) {
      await demoDeleteDictionary(code, id);
    } else {
      await apiFetch<null>(`${BASE}/${code}/${id}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: authHeaders(getState()),
      });
    }
    return id;
  } catch (error) {
    return rejectWithValue(errorMessage(error));
  }
});

export const restoreWeighingDictionaryItem = createAsyncThunk<
  number,
  { code: string; id: number },
  { rejectValue: string; state: RootState }
>('weighing/dictionaries/restore', async ({ code, id }, { rejectWithValue, getState }) => {
  try {
    if (isWeighingDemoMode) {
      await demoRestoreDictionary(code, id);
    } else {
      await apiFetch<null>(`${BASE}/${code}/${id}/restore`, {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(getState()),
      });
    }
    return id;
  } catch (error) {
    return rejectWithValue(errorMessage(error));
  }
});

export type { WeighingDictionaryPayload };

export const fetchWeighingSessions = createAsyncThunk<
  WeighingSessionListResponse,
  {
    status?: string;
    search?: string;
    dateFrom?: string;
    dateTo?: string;
    sort?: string;
    dir?: string;
    operationTypeId?: string;
    cargoId?: string;
    driverId?: string;
    counterpartyId?: string;
    carrierId?: string;
    page?: number;
    pageSize?: number;
  },
  { rejectValue: string; state: RootState }
>('weighing/sessions/fetch', async (params, { rejectWithValue, getState }) => {
  try {
    const query = new URLSearchParams({
      status: params.status ?? 'open',
      page: String(params.page ?? 1),
      pageSize: String(params.pageSize ?? 25),
    });

    if (params.search?.trim()) {
      query.set('search', params.search.trim());
    }
    if (params.dateFrom) {
      query.set('dateFrom', params.dateFrom);
    }
    if (params.dateTo) {
      query.set('dateTo', params.dateTo);
    }
    if (params.sort) {
      query.set('sort', params.sort);
    }
    if (params.dir) {
      query.set('dir', params.dir);
    }
    if (params.operationTypeId) {
      query.set('operationTypeId', params.operationTypeId);
    }
    if (params.cargoId) {
      query.set('cargoId', params.cargoId);
    }
    if (params.driverId) {
      query.set('driverId', params.driverId);
    }
    if (params.counterpartyId) {
      query.set('counterpartyId', params.counterpartyId);
    }
    if (params.carrierId) {
      query.set('carrierId', params.carrierId);
    }

    return await apiFetch<WeighingSessionListResponse>(
      `${SESSIONS}?${query.toString()}`,
      {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(getState()),
      },
    );
  } catch (error) {
    return rejectWithValue(errorMessage(error));
  }
});

export const fetchWeighingSessionDetail = createAsyncThunk<
  {
    session: WeighingSession;
    measurements: WeighingMeasurementRecord[];
    photos: WeighingPhoto[];
  },
  number,
  { rejectValue: string; state: RootState }
>('weighing/sessions/detail', async (id, { rejectWithValue, getState }) => {
  try {
    const headers = authHeaders(getState());
    const [session, measurements, photos] = await Promise.all([
      apiFetch<WeighingSession>(`${SESSIONS}/${id}`, {
        method: 'GET',
        credentials: 'include',
        headers,
      }),
      apiFetch<{ items: WeighingMeasurementRecord[] }>(`${SESSIONS}/${id}/measurements`, {
        method: 'GET',
        credentials: 'include',
        headers,
      }),
      apiFetch<{ items: WeighingPhoto[] }>(`${SESSIONS}/${id}/photos`, {
        method: 'GET',
        credentials: 'include',
        headers,
      }),
    ]);

    return { session, measurements: measurements.items, photos: photos.items };
  } catch (error) {
    return rejectWithValue(errorMessage(error));
  }
});

export const uploadWeighingSessionPhoto = createAsyncThunk<
  WeighingPhoto,
  { sessionId: number; base64: string; contentType: string; firstWeight: boolean },
  { rejectValue: string; state: RootState }
>('weighing/sessions/photo', async (payload, { rejectWithValue, getState }) => {
  try {
    return await apiFetch<WeighingPhoto>(`${SESSIONS}/${payload.sessionId}/photos`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders(getState()),
      },
      body: JSON.stringify({
        base64: payload.base64,
        contentType: payload.contentType,
        firstWeight: payload.firstWeight,
      }),
    });
  } catch (error) {
    return rejectWithValue(errorMessage(error));
  }
});

export const createWeighingSession = createAsyncThunk<
  WeighingSession,
  CreateWeighingSessionPayload,
  { rejectValue: string; state: RootState }
>('weighing/sessions/create', async (payload, { rejectWithValue, getState }) => {
  try {
    return await apiFetch<WeighingSession>(SESSIONS, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders(getState()),
      },
      body: JSON.stringify(payload),
    });
  } catch (error) {
    return rejectWithValue(errorMessage(error));
  }
});

export const createFlowWeighingSession = createAsyncThunk<
  WeighingSession,
  CreateFlowWeighingSessionPayload,
  { rejectValue: string; state: RootState }
>('weighing/sessions/flow', async (payload, { rejectWithValue, getState }) => {
  try {
    return await apiFetch<WeighingSession>(`${SESSIONS}/flow`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders(getState()),
      },
      body: JSON.stringify(payload),
    });
  } catch (error) {
    return rejectWithValue(errorMessage(error));
  }
});

export const closeWeighingSession = createAsyncThunk<  WeighingSession,
  { id: number; measurement: WeighingMeasurement },
  { rejectValue: string; state: RootState }
>('weighing/sessions/close', async ({ id, measurement }, { rejectWithValue, getState }) => {
  try {
    return await apiFetch<WeighingSession>(`${SESSIONS}/${id}/second`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders(getState()),
      },
      body: JSON.stringify({ measurement }),
    });
  } catch (error) {
    return rejectWithValue(errorMessage(error));
  }
});

export const cancelWeighingSession = createAsyncThunk<
  number,
  number,
  { rejectValue: string; state: RootState }
>('weighing/sessions/cancel', async (id, { rejectWithValue, getState }) => {
  try {
    await apiFetch<null>(`${SESSIONS}/${id}/cancel`, {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders(getState()),
    });
    return id;
  } catch (error) {
    return rejectWithValue(errorMessage(error));
  }
});

export const fetchWeighingPasses = createAsyncThunk<
  WeighingPassListResponse,
  { status?: string; search?: string; page?: number; pageSize?: number },
  { rejectValue: string; state: RootState }
>('weighing/passes/fetch', async (params, { rejectWithValue, getState }) => {
  try {
    const query = new URLSearchParams({
      status: params.status ?? 'active',
      page: String(params.page ?? 1),
      pageSize: String(params.pageSize ?? 50),
    });
    if (params.search?.trim()) {
      query.set('search', params.search.trim());
    }

    return await apiFetch<WeighingPassListResponse>(
      `${PASSES}?${query.toString()}`,
      {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(getState()),
      },
    );
  } catch (error) {
    return rejectWithValue(errorMessage(error));
  }
});

export const createWeighingPass = createAsyncThunk<
  WeighingPass,
  CreateWeighingPassPayload,
  { rejectValue: string; state: RootState }
>('weighing/passes/create', async (payload, { rejectWithValue, getState }) => {
  try {
    return await apiFetch<WeighingPass>(PASSES, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders(getState()),
      },
      body: JSON.stringify(payload),
    });
  } catch (error) {
    return rejectWithValue(errorMessage(error));
  }
});

export const setWeighingPassEnabled = createAsyncThunk<
  WeighingPass,
  { id: number; enabled: boolean },
  { rejectValue: string; state: RootState }
>('weighing/passes/enabled', async ({ id, enabled }, { rejectWithValue, getState }) => {
  try {
    return await apiFetch<WeighingPass>(`${PASSES}/${id}/enabled`, {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders(getState()),
      },
      body: JSON.stringify({ enabled }),
    });
  } catch (error) {
    return rejectWithValue(errorMessage(error));
  }
});
