import {
  WAREHOUSE_CREDENTIALS_PATH,
  WAREHOUSE_HOLDINGS_PATH,
  WAREHOUSE_LOSSES_PATH,
  WAREHOUSE_LOSSES_XLSX_PATH,
  WAREHOUSE_ROOMS_PATH,
  warehouseCredentialRevealPath,
  warehouseHoldingPath,
  warehouseUrl,
} from '@/features/Warehouse/warehouseApi';
import { WAREHOUSE_PAGE_SIZE, WAREHOUSE_TAB_HOLDER_TYPE } from '@/features/Warehouse/constants';
import { apiFetch } from '@/lib/api';
import { downloadAuthedFile } from '@/lib/download';
import type {
  WarehouseCredential,
  WarehouseFilters,
  WarehouseHolding,
  WarehouseHoldingPatch,
  WarehouseLossRow,
  WarehousePagination,
} from '@/types/features/warehouse';
import type { AppDispatch, RootState } from '../store';
import {
  warehouseCredentialsFetch,
  warehouseCredentialsFetched,
  warehouseCredentialsFetchError,
  warehouseHoldingPatched,
  warehouseHoldingSaveStart,
  warehouseHoldingSaveStop,
  warehouseHoldingsFetch,
  warehouseHoldingsFetched,
  warehouseHoldingsFetchError,
  warehouseLossesFetch,
  warehouseLossesFetched,
  warehouseLossesFetchError,
  warehouseRoomsFetched,
} from './warehouseSlice';

function authHeaders(state: RootState): HeadersInit {
  return { Authorization: `Bearer ${state.auth.accessToken}` };
}

function jsonHeaders(state: RootState): HeadersInit {
  return { ...authHeaders(state), 'Content-Type': 'application/json' };
}

/**
 * Общие для холдингов и потерь фильтры.
 * Булевы флаги при `false` не отправляем вовсе: пустой/нулевой параметр разные
 * сервисы читают по-разному, а отсутствие параметра однозначно значит «не фильтруем».
 */
function appendFilterParams(query: URLSearchParams, filters: WarehouseFilters): void {
  const search = filters.search.trim();
  if (search !== '') {
    query.set('search', search);
  }
  if (filters.room !== '') {
    query.set('room', filters.room);
  }
  if (filters.onlyUncounted) {
    query.set('only_uncounted', 'true');
  }
  if (filters.onlyDiff) {
    query.set('only_diff', 'true');
  }
}

interface HoldingsListResponse {
  holdings?: WarehouseHolding[];
  pagination?: WarehousePagination;
}

export interface FetchWarehouseHoldingsParams {
  offset?: number;
}

/** Список холдингов текущей вкладки (`GET /holdings`). */
export const fetchWarehouseHoldings = (params: FetchWarehouseHoldingsParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(warehouseHoldingsFetch());

      const state = getState();
      const { tab, filters } = state.warehouse;
      const offset = params.offset ?? state.warehouse.offset;

      const query = new URLSearchParams({
        limit: String(WAREHOUSE_PAGE_SIZE),
        offset: String(offset),
      });
      const holderType = WAREHOUSE_TAB_HOLDER_TYPE[tab];
      if (holderType !== null) {
        query.set('holder_type', holderType);
      }
      appendFilterParams(query, filters);

      const responseData = await apiFetch<HoldingsListResponse>(
        warehouseUrl(WAREHOUSE_HOLDINGS_PATH, query),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(state),
        },
      );

      dispatch(
        warehouseHoldingsFetched({
          holdings: Array.isArray(responseData.holdings) ? responseData.holdings : [],
          pagination: responseData.pagination ?? null,
          offset,
        }),
      );
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(warehouseHoldingsFetchError(message));
      throw e;
    }
  };

/**
 * Правка строки (`PATCH /holdings/{id}`).
 *
 * ⚠ `qtyActual` уходит СТРОКОЙ ровно в том виде, в каком её нормализовал ввод.
 * Приводить к числу нельзя: float испортит `NUMERIC(14,3)` на бэкенде.
 * `qtyActual: null` — осознанный сброс факта обратно в «не считали».
 */
export const patchWarehouseHolding = (holdingId: number, patch: WarehouseHoldingPatch) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<WarehouseHolding | null> => {
    if (Object.keys(patch).length === 0) {
      return null;
    }

    dispatch(warehouseHoldingSaveStart(holdingId));
    try {
      const { holding } = await apiFetch<{ holding: WarehouseHolding }>(
        warehouseUrl(warehouseHoldingPath(holdingId)),
        {
          method: 'PATCH',
          credentials: 'include',
          headers: jsonHeaders(getState()),
          body: JSON.stringify(patch),
        },
      );

      dispatch(warehouseHoldingPatched(holding));
      return holding;
    } finally {
      dispatch(warehouseHoldingSaveStop(holdingId));
    }
  };

/** Справочник кабинетов для фильтра (`GET /rooms` → `{rooms: string[]}`). */
export const fetchWarehouseRooms = () =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const { rooms } = await apiFetch<{ rooms?: string[] }>(
      warehouseUrl(WAREHOUSE_ROOMS_PATH),
      {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(getState()),
      },
    );

    dispatch(warehouseRoomsFetched(Array.isArray(rooms) ? rooms : []));
  };

interface LossesListResponse {
  losses?: WarehouseLossRow[];
  pagination?: WarehousePagination;
}

export interface FetchWarehouseLossesParams {
  offset?: number;
}

/** Журнал потерь (`GET /reports/losses`). Фильтры обхода применяются и здесь. */
export const fetchWarehouseLosses = (params: FetchWarehouseLossesParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(warehouseLossesFetch());

      const state = getState();
      const offset = params.offset ?? state.warehouse.losses.offset;

      const query = new URLSearchParams({
        limit: String(WAREHOUSE_PAGE_SIZE),
        offset: String(offset),
      });
      appendFilterParams(query, state.warehouse.filters);

      const responseData = await apiFetch<LossesListResponse>(
        warehouseUrl(WAREHOUSE_LOSSES_PATH, query),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(state),
        },
      );

      dispatch(
        warehouseLossesFetched({
          rows: Array.isArray(responseData.losses) ? responseData.losses : [],
          pagination: responseData.pagination ?? null,
          offset,
        }),
      );
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(warehouseLossesFetchError(message));
      throw e;
    }
  };

/** Выгрузка журнала потерь в xlsx: качаем blob с Bearer-токеном и отдаём браузеру. */
export const downloadWarehouseLosses = () =>
  async (_dispatch: AppDispatch, getState: () => RootState) => {
    const query = new URLSearchParams();
    appendFilterParams(query, getState().warehouse.filters);

    await downloadAuthedFile(
      warehouseUrl(WAREHOUSE_LOSSES_XLSX_PATH, query),
      'Журнал потерь.xlsx',
    );
  };

/**
 * Доступы к строке (`GET /credentials?holding_id=`).
 * ⚠ В ответе нет секрета — только метаданные и флаг `hasSecret`.
 */
export const fetchWarehouseCredentials = (holdingId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(warehouseCredentialsFetch());

      const { credentials } = await apiFetch<{ credentials?: WarehouseCredential[] }>(
        warehouseUrl(
          WAREHOUSE_CREDENTIALS_PATH,
          new URLSearchParams({ holding_id: String(holdingId) }),
        ),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(getState()),
        },
      );

      dispatch(warehouseCredentialsFetched(Array.isArray(credentials) ? credentials : []));
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(warehouseCredentialsFetchError(message));
      throw e;
    }
  };

/**
 * Раскрытие секрета (`POST /credentials/{id}/reveal`).
 *
 * ⚠ Намеренно НЕ thunk: результат нельзя класть в redux. Значение возвращается
 * вызывающему компоненту и живёт только в его локальном состоянии, пока показано.
 * Каждый вызов пишется в аудит на бэкенде. Не логировать.
 */
export async function revealWarehouseCredential(
  accessToken: string,
  credentialId: number,
): Promise<string> {
  const { secret } = await apiFetch<{ secret: string }>(
    warehouseUrl(warehouseCredentialRevealPath(credentialId)),
    {
      method: 'POST',
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  return secret;
}
