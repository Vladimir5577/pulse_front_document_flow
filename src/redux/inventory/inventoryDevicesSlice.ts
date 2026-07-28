import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { DEFAULT_PAGE } from '@/config';
import type { RootState } from '@/redux/store';
import type {
  InventoryCredentialViewLog,
  InventoryDevice,
  InventoryDeviceConsumptionTotal,
  InventoryDeviceCredential,
  InventoryDeviceFilters,
  InventoryDeviceRepair,
  InventoryDevicesState,
  InventoryMovement,
  InventoryPagination,
} from '@/types/features/inventory';

const initialFilters: InventoryDeviceFilters = {
  search: '',
  status: '',
  nomenclatureId: '',
};

const emptyCurrent: InventoryDevicesState['current'] = {
  device: null,
  credentials: [],
  repairs: [],
  movements: [],
  consumption: [],
  consumptionTotals: [],
  viewLog: [],
  loading: false,
  error: null,
  saving: false,
};

const initialState: InventoryDevicesState = {
  items: [],
  pagination: null,
  filters: initialFilters,
  page: DEFAULT_PAGE,
  loading: false,
  error: null,
  current: emptyCurrent,
};

const inventoryDevicesSlice = createSlice({
  name: 'inventoryDevices',
  initialState,
  reducers: {
    inventoryDevicesFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    inventoryDevicesFetched: (
      state,
      action: PayloadAction<{
        items: InventoryDevice[];
        pagination: InventoryPagination | null;
        filters: InventoryDeviceFilters;
        page: number;
      }>,
    ) => {
      state.loading = false;
      state.items = action.payload.items;
      state.pagination = action.payload.pagination;
      state.filters = action.payload.filters;
      state.page = action.payload.page;
    },
    inventoryDevicesFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    setInventoryDevicesQuery: (
      state,
      action: PayloadAction<{
        filters?: Partial<InventoryDeviceFilters>;
        page?: number;
      }>,
    ) => {
      if (action.payload.filters) {
        state.filters = { ...state.filters, ...action.payload.filters };
      }
      if (action.payload.page !== undefined) {
        state.page = action.payload.page;
      }
    },

    // Открытая карточка устройства (`GET /devices/{id}`)
    inventoryDeviceCurrentFetch: (state) => {
      state.current.loading = true;
      state.current.error = null;
    },
    inventoryDeviceCurrentFetched: (state, action: PayloadAction<InventoryDevice>) => {
      state.current.loading = false;
      state.current.device = action.payload;
    },
    inventoryDeviceCurrentFetchError: (state, action: PayloadAction<string>) => {
      state.current.loading = false;
      state.current.error = action.payload;
    },
    clearInventoryDeviceCurrent: (state) => {
      state.current = { ...emptyCurrent };
    },

    // Сохранение карточки — блокирует кнопки формы
    inventoryDeviceSavingStart: (state) => {
      state.current.saving = true;
    },
    inventoryDeviceSavingStop: (state) => {
      state.current.saving = false;
    },

    // Данные вкладок карточки — грузятся лениво, поэтому сеттеры отдельные.
    // ⚠ Раскрытого секрета здесь НЕТ и быть не должно: он живёт только
    // в локальном состоянии вкладки доступов, ровно столько, сколько показан.
    setInventoryDeviceCredentials: (state, action: PayloadAction<InventoryDeviceCredential[]>) => {
      state.current.credentials = action.payload;
    },
    setInventoryDeviceRepairs: (state, action: PayloadAction<InventoryDeviceRepair[]>) => {
      state.current.repairs = action.payload;
    },
    setInventoryDeviceMovements: (state, action: PayloadAction<InventoryMovement[]>) => {
      state.current.movements = action.payload;
    },
    setInventoryDeviceConsumption: (
      state,
      action: PayloadAction<{
        consumption: InventoryMovement[];
        totals: InventoryDeviceConsumptionTotal[];
      }>,
    ) => {
      state.current.consumption = action.payload.consumption;
      state.current.consumptionTotals = action.payload.totals;
    },
    setInventoryCredentialViewLog: (state, action: PayloadAction<InventoryCredentialViewLog[]>) => {
      state.current.viewLog = action.payload;
    },
  },
});

export const {
  inventoryDevicesFetch,
  inventoryDevicesFetched,
  inventoryDevicesFetchError,
  setInventoryDevicesQuery,
  inventoryDeviceCurrentFetch,
  inventoryDeviceCurrentFetched,
  inventoryDeviceCurrentFetchError,
  clearInventoryDeviceCurrent,
  inventoryDeviceSavingStart,
  inventoryDeviceSavingStop,
  setInventoryDeviceCredentials,
  setInventoryDeviceRepairs,
  setInventoryDeviceMovements,
  setInventoryDeviceConsumption,
  setInventoryCredentialViewLog,
} = inventoryDevicesSlice.actions;

/**
 * Слайс регистрирует владелец в `store.ts`; до регистрации `RootState` его не содержит.
 * Селекторы фичи типизируются от этого расширенного типа, чтобы код собирался уже сейчас.
 */
export type InventoryDevicesRootState = RootState & {
  inventoryDevices: InventoryDevicesState;
};

export const selectInventoryDevices = (state: RootState): InventoryDevicesState =>
  (state as InventoryDevicesRootState).inventoryDevices;

export default inventoryDevicesSlice.reducer;
