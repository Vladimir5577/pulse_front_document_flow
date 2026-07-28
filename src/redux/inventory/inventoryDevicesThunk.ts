import { toast } from '@/components/Toast';
import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from '@/config';
import {
  INVENTORY_CREDENTIAL_VIEW_LOG_PATH,
  INVENTORY_DEVICES_PATH,
  inventoryCredentialPath,
  inventoryCredentialRevealPath,
  inventoryDeviceConsumptionPath,
  inventoryDeviceCredentialsPath,
  inventoryDeviceMovementsPath,
  inventoryDevicePath,
  inventoryDeviceRepairsPath,
  inventoryErrorMessage,
  inventoryRepairPath,
  inventoryUrl,
} from '@/features/Inventory/inventoryApi';
import { apiFetch } from '@/lib/api';
import type { RootState } from '@/redux/store';
import type {
  InventoryCredentialViewLog,
  InventoryDevice,
  InventoryDeviceConsumptionTotal,
  InventoryDeviceCredential,
  InventoryDeviceCredentialInput,
  InventoryDeviceFilters,
  InventoryDeviceInput,
  InventoryDeviceRepair,
  InventoryDeviceRepairInput,
  InventoryMovement,
  InventoryPagination,
  InventoryRevealedSecret,
} from '@/types/features/inventory';
import type { AppDispatch } from '../store';
import {
  inventoryDeviceCurrentFetch,
  inventoryDeviceCurrentFetched,
  inventoryDeviceCurrentFetchError,
  inventoryDevicesFetch,
  inventoryDevicesFetched,
  inventoryDevicesFetchError,
  setInventoryCredentialViewLog,
  setInventoryDeviceConsumption,
  setInventoryDeviceCredentials,
  setInventoryDeviceMovements,
  setInventoryDeviceRepairs,
  type InventoryDevicesRootState,
} from './inventoryDevicesSlice';

export interface FetchInventoryDevicesParams {
  page?: number;
  filters?: Partial<InventoryDeviceFilters>;
}

interface InventoryDevicesListResponse {
  devices?: InventoryDevice[];
  pagination?: InventoryPagination;
}

function authHeaders(state: RootState): HeadersInit {
  return { Authorization: `Bearer ${state.auth.accessToken}` };
}

function devicesState(state: RootState) {
  return (state as InventoryDevicesRootState).inventoryDevices;
}

/** Показывает человеческую ошибку по коду SpaApiError и пробрасывает её дальше. */
function toastInventoryError(e: unknown): never {
  toast.error(inventoryErrorMessage(e));
  throw e;
}

export const fetchInventoryDevices = (params: FetchInventoryDevicesParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(inventoryDevicesFetch());

      const state = getState();
      const current = devicesState(state);
      const page = params.page ?? current.page ?? DEFAULT_PAGE;
      const filters: InventoryDeviceFilters = { ...current.filters, ...params.filters };

      const query = new URLSearchParams({
        page: String(page),
        page_size: String(DEFAULT_PAGE_SIZE),
      });
      if (filters.status !== '') {
        query.set('status', filters.status);
      }
      if (filters.nomenclatureId !== '') {
        query.set('nomenclature_id', filters.nomenclatureId);
      }
      if (filters.search.trim() !== '') {
        query.set('search', filters.search.trim());
      }

      const responseData = await apiFetch<InventoryDevicesListResponse>(
        inventoryUrl(INVENTORY_DEVICES_PATH, query),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(state),
        },
      );

      dispatch(
        inventoryDevicesFetched({
          items: Array.isArray(responseData.devices) ? responseData.devices : [],
          pagination: responseData.pagination ?? null,
          filters: { ...filters, search: filters.search.trim() },
          page,
        }),
      );
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(inventoryDevicesFetchError(message));
      throw e;
    }
  };

/** Карточка устройства. Ответ в конверте `{device}` — разворот обязателен. */
export const fetchInventoryDevice = (id: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(inventoryDeviceCurrentFetch());

      const { device } = await apiFetch<{ device: InventoryDevice }>(
        inventoryUrl(inventoryDevicePath(id)),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(getState()),
        },
      );

      dispatch(inventoryDeviceCurrentFetched(device));
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(inventoryDeviceCurrentFetchError(message));
      throw e;
    }
  };

/** Создание карточки (только ADMIN). Возвращает созданное устройство для открытия карточки. */
export const createInventoryDevice = (input: InventoryDeviceInput) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<InventoryDevice> => {
    try {
      const { device } = await apiFetch<{ device: InventoryDevice }>(
        inventoryUrl(INVENTORY_DEVICES_PATH),
        {
          method: 'POST',
          credentials: 'include',
          headers: { ...authHeaders(getState()), 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
          isCustomErrorHandler: true,
        },
      );

      return device;
    } catch (e: unknown) {
      return toastInventoryError(e);
    }
  };

/** Правка карточки. Обновляет открытую карточку в стейте, чтобы вкладки видели свежие данные. */
export const updateInventoryDevice = (id: number, input: InventoryDeviceInput) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<InventoryDevice> => {
    try {
      const { device } = await apiFetch<{ device: InventoryDevice }>(
        inventoryUrl(inventoryDevicePath(id)),
        {
          method: 'PATCH',
          credentials: 'include',
          headers: { ...authHeaders(getState()), 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
          isCustomErrorHandler: true,
        },
      );

      dispatch(inventoryDeviceCurrentFetched(device));
      return device;
    } catch (e: unknown) {
      return toastInventoryError(e);
    }
  };

/** Мягкое удаление карточки (только ADMIN); после успеха обновляет реестр. */
export const deleteInventoryDevice = (id: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      await apiFetch(inventoryUrl(inventoryDevicePath(id)), {
        method: 'DELETE',
        credentials: 'include',
        headers: authHeaders(getState()),
        isCustomErrorHandler: true,
      });
      toast.success('Устройство удалено');
      await dispatch(fetchInventoryDevices());
    } catch (e: unknown) {
      toastInventoryError(e);
    }
  };

// ---------------------------------------------------------------------------
// Доступы (только ADMIN). Секрета в ответах нет — он приходит только из reveal.
// ---------------------------------------------------------------------------

export const fetchInventoryDeviceCredentials = (deviceId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      const { credentials } = await apiFetch<{ credentials: InventoryDeviceCredential[] }>(
        inventoryUrl(inventoryDeviceCredentialsPath(deviceId)),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(getState()),
        },
      );

      dispatch(setInventoryDeviceCredentials(Array.isArray(credentials) ? credentials : []));
    } catch (e: unknown) {
      // Список вкладки — не критичный запрос карточки: ошибку показываем, но не роняем карточку.
      toastInventoryError(e);
    }
  };

/** Создание доступа; после успеха перечитывает список и карточку (счётчик доступов). */
export const createInventoryDeviceCredential = (
  deviceId: number,
  input: InventoryDeviceCredentialInput,
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<InventoryDeviceCredential> => {
    try {
      const { credential } = await apiFetch<{ credential: InventoryDeviceCredential }>(
        inventoryUrl(inventoryDeviceCredentialsPath(deviceId)),
        {
          method: 'POST',
          credentials: 'include',
          headers: { ...authHeaders(getState()), 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
          isCustomErrorHandler: true,
        },
      );

      toast.success('Доступ добавлен');
      await dispatch(fetchInventoryDeviceCredentials(deviceId));
      await dispatch(fetchInventoryDevice(deviceId));
      return credential;
    } catch (e: unknown) {
      return toastInventoryError(e);
    }
  };

/**
 * Правка доступа. ⚠ Секрет перезаписывается, ТОЛЬКО если в `input` передан
 * `login` или `password` — форма обязана опускать пустые поля, иначе правка
 * заголовка сотрёт пароль.
 */
export const updateInventoryDeviceCredential = (
  credentialId: number,
  deviceId: number,
  input: InventoryDeviceCredentialInput,
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<InventoryDeviceCredential> => {
    try {
      const { credential } = await apiFetch<{ credential: InventoryDeviceCredential }>(
        inventoryUrl(inventoryCredentialPath(credentialId)),
        {
          method: 'PATCH',
          credentials: 'include',
          headers: { ...authHeaders(getState()), 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
          isCustomErrorHandler: true,
        },
      );

      toast.success('Доступ обновлён');
      await dispatch(fetchInventoryDeviceCredentials(deviceId));
      return credential;
    } catch (e: unknown) {
      return toastInventoryError(e);
    }
  };

/**
 * Удаление доступа. Если у записи есть журнал просмотров, строку удалить нельзя
 * (RESTRICT в БД) — бэкенд затирает секрет и отвечает `wiped: true`; текст тоста
 * зависит от этого флага.
 */
export const deleteInventoryDeviceCredential = (credentialId: number, deviceId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      const { wiped } = await apiFetch<{
        wiped: boolean;
        credential: InventoryDeviceCredential | null;
      }>(inventoryUrl(inventoryCredentialPath(credentialId)), {
        method: 'DELETE',
        credentials: 'include',
        headers: authHeaders(getState()),
        isCustomErrorHandler: true,
      });

      if (wiped) {
        toast.success('Секрет удалён, запись оставлена для журнала');
      } else {
        toast.success('Доступ удалён');
      }
      await dispatch(fetchInventoryDeviceCredentials(deviceId));
      await dispatch(fetchInventoryDevice(deviceId));
    } catch (e: unknown) {
      toastInventoryError(e);
    }
  };

/**
 * Раскрытие секрета — НЕ thunk нарочно: значение возвращается прямо в компонент
 * и не попадает в redux (живёт ровно столько, сколько показано на экране).
 * Каждый вызов пишется в журнал просмотров на бэкенде.
 */
export async function revealInventoryCredential(
  accessToken: string,
  credentialId: number,
): Promise<InventoryRevealedSecret> {
  try {
    const { secret } = await apiFetch<{
      credential: InventoryDeviceCredential;
      secret: InventoryRevealedSecret;
    }>(inventoryUrl(inventoryCredentialRevealPath(credentialId)), {
      method: 'POST',
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
      isCustomErrorHandler: true,
    });

    return secret;
  } catch (e: unknown) {
    return toastInventoryError(e);
  }
}

/** Журнал просмотров кредов (только ADMIN). Пагинацию не храним — берём первую сотню. */
export const fetchInventoryCredentialViewLog = (
  params: { credentialId?: number; deviceId?: number } = {},
) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      const query = new URLSearchParams({
        page: String(DEFAULT_PAGE),
        page_size: '100',
      });
      if (params.credentialId != null) {
        query.set('credential_id', String(params.credentialId));
      }
      // Без device_id вкладка «Журнал доступов» в карточке одного устройства
      // показывала бы просмотры по всем устройствам сразу.
      if (params.deviceId != null) {
        query.set('device_id', String(params.deviceId));
      }

      const { credential_view_log: viewLog } = await apiFetch<{
        credential_view_log: InventoryCredentialViewLog[];
        pagination?: InventoryPagination;
      }>(inventoryUrl(INVENTORY_CREDENTIAL_VIEW_LOG_PATH, query), {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(getState()),
      });

      dispatch(setInventoryCredentialViewLog(Array.isArray(viewLog) ? viewLog : []));
    } catch (e: unknown) {
      toastInventoryError(e);
    }
  };

// ---------------------------------------------------------------------------
// Ремонты
// ---------------------------------------------------------------------------

export const fetchInventoryDeviceRepairs = (deviceId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      const { repairs } = await apiFetch<{ repairs: InventoryDeviceRepair[] }>(
        inventoryUrl(inventoryDeviceRepairsPath(deviceId)),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(getState()),
        },
      );

      dispatch(setInventoryDeviceRepairs(Array.isArray(repairs) ? repairs : []));
    } catch (e: unknown) {
      toastInventoryError(e);
    }
  };

/** Добавление ремонта; после успеха перечитывает список и карточку (счётчик ремонтов). */
export const createInventoryDeviceRepair = (deviceId: number, input: InventoryDeviceRepairInput) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<InventoryDeviceRepair> => {
    try {
      const { repair } = await apiFetch<{ repair: InventoryDeviceRepair }>(
        inventoryUrl(inventoryDeviceRepairsPath(deviceId)),
        {
          method: 'POST',
          credentials: 'include',
          headers: { ...authHeaders(getState()), 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
          isCustomErrorHandler: true,
        },
      );

      toast.success('Ремонт добавлен');
      await dispatch(fetchInventoryDeviceRepairs(deviceId));
      await dispatch(fetchInventoryDevice(deviceId));
      return repair;
    } catch (e: unknown) {
      return toastInventoryError(e);
    }
  };

export const updateInventoryDeviceRepair = (
  repairId: number,
  deviceId: number,
  input: InventoryDeviceRepairInput,
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<InventoryDeviceRepair> => {
    try {
      const { repair } = await apiFetch<{ repair: InventoryDeviceRepair }>(
        inventoryUrl(inventoryRepairPath(repairId)),
        {
          method: 'PATCH',
          credentials: 'include',
          headers: { ...authHeaders(getState()), 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
          isCustomErrorHandler: true,
        },
      );

      toast.success('Ремонт обновлён');
      await dispatch(fetchInventoryDeviceRepairs(deviceId));
      return repair;
    } catch (e: unknown) {
      return toastInventoryError(e);
    }
  };

export const deleteInventoryDeviceRepair = (repairId: number, deviceId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      await apiFetch(inventoryUrl(inventoryRepairPath(repairId)), {
        method: 'DELETE',
        credentials: 'include',
        headers: authHeaders(getState()),
        isCustomErrorHandler: true,
      });
      toast.success('Ремонт удалён');
      await dispatch(fetchInventoryDeviceRepairs(deviceId));
      await dispatch(fetchInventoryDevice(deviceId));
    } catch (e: unknown) {
      toastInventoryError(e);
    }
  };

// ---------------------------------------------------------------------------
// Движения и расход материалов
// ---------------------------------------------------------------------------

export const fetchInventoryDeviceMovements = (deviceId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      const { movements } = await apiFetch<{ movements: InventoryMovement[] }>(
        inventoryUrl(inventoryDeviceMovementsPath(deviceId)),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(getState()),
        },
      );

      dispatch(setInventoryDeviceMovements(Array.isArray(movements) ? movements : []));
    } catch (e: unknown) {
      toastInventoryError(e);
    }
  };

export const fetchInventoryDeviceConsumption = (deviceId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      const { consumption, totals } = await apiFetch<{
        consumption: InventoryMovement[];
        totals: InventoryDeviceConsumptionTotal[];
      }>(inventoryUrl(inventoryDeviceConsumptionPath(deviceId)), {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(getState()),
      });

      dispatch(
        setInventoryDeviceConsumption({
          consumption: Array.isArray(consumption) ? consumption : [],
          totals: Array.isArray(totals) ? totals : [],
        }),
      );
    } catch (e: unknown) {
      toastInventoryError(e);
    }
  };
