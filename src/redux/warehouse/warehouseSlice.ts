import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  WarehouseCredential,
  WarehouseFilters,
  WarehouseHolding,
  WarehouseLossRow,
  WarehousePagination,
  WarehouseState,
  WarehouseTabId,
} from '@/types/features/warehouse';

const initialState: WarehouseState = {
  tab: 'person',
  filters: {
    search: '',
    room: '',
    onlyUncounted: false,
    onlyDiff: false,
  },
  holdings: [],
  pagination: null,
  offset: 0,
  loading: false,
  error: null,
  savingHoldingIds: [],
  rooms: [],
  losses: {
    rows: [],
    pagination: null,
    offset: 0,
    loading: false,
    error: null,
  },
  detail: {
    holdingId: null,
    credentials: [],
    loading: false,
    error: null,
  },
};

const warehouseSlice = createSlice({
  name: 'warehouse',
  initialState,
  reducers: {
    warehouseTabChanged: (state, action: PayloadAction<WarehouseTabId>) => {
      state.tab = action.payload;
      // Смена вкладки — это другой срез: смещение прошлого списка к нему не относится.
      state.offset = 0;
      state.losses.offset = 0;
    },
    setWarehouseFilters: (state, action: PayloadAction<Partial<WarehouseFilters>>) => {
      state.filters = { ...state.filters, ...action.payload };
      state.offset = 0;
      state.losses.offset = 0;
    },

    warehouseHoldingsFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    warehouseHoldingsFetched: (
      state,
      action: PayloadAction<{
        holdings: WarehouseHolding[];
        pagination: WarehousePagination | null;
        offset: number;
      }>,
    ) => {
      state.loading = false;
      state.holdings = action.payload.holdings;
      state.pagination = action.payload.pagination;
      state.offset = action.payload.offset;
    },
    warehouseHoldingsFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },

    warehouseHoldingSaveStart: (state, action: PayloadAction<number>) => {
      if (!state.savingHoldingIds.includes(action.payload)) {
        state.savingHoldingIds.push(action.payload);
      }
    },
    warehouseHoldingSaveStop: (state, action: PayloadAction<number>) => {
      state.savingHoldingIds = state.savingHoldingIds.filter((id) => id !== action.payload);
    },
    /**
     * Строка после PATCH. Не выбрасываем её из списка, даже если она перестала
     * подходить под `only_uncounted`: оператор только что ввёл факт и должен видеть
     * результат, а не смотреть, как строка исчезает у него из-под курсора.
     */
    warehouseHoldingPatched: (state, action: PayloadAction<WarehouseHolding>) => {
      const index = state.holdings.findIndex((holding) => holding.id === action.payload.id);
      if (index !== -1) {
        state.holdings[index] = action.payload;
      }
    },

    warehouseRoomsFetched: (state, action: PayloadAction<string[]>) => {
      state.rooms = action.payload;
    },

    warehouseLossesFetch: (state) => {
      state.losses.loading = true;
      state.losses.error = null;
    },
    warehouseLossesFetched: (
      state,
      action: PayloadAction<{
        rows: WarehouseLossRow[];
        pagination: WarehousePagination | null;
        offset: number;
      }>,
    ) => {
      state.losses.loading = false;
      state.losses.rows = action.payload.rows;
      state.losses.pagination = action.payload.pagination;
      state.losses.offset = action.payload.offset;
    },
    warehouseLossesFetchError: (state, action: PayloadAction<string>) => {
      state.losses.loading = false;
      state.losses.error = action.payload;
    },

    /** Открытие техкарты. Список доступов подгружается отдельным запросом. */
    warehouseDetailOpened: (state, action: PayloadAction<number>) => {
      state.detail.holdingId = action.payload;
      state.detail.credentials = [];
      state.detail.error = null;
    },
    warehouseDetailClosed: (state) => {
      state.detail = { holdingId: null, credentials: [], loading: false, error: null };
    },
    warehouseCredentialsFetch: (state) => {
      state.detail.loading = true;
      state.detail.error = null;
    },
    /** ⚠ Здесь только метаданные доступов. Секрет в стор не кладём никогда. */
    warehouseCredentialsFetched: (state, action: PayloadAction<WarehouseCredential[]>) => {
      state.detail.loading = false;
      state.detail.credentials = action.payload;
    },
    warehouseCredentialsFetchError: (state, action: PayloadAction<string>) => {
      state.detail.loading = false;
      state.detail.error = action.payload;
    },
  },
});

export const {
  warehouseTabChanged,
  setWarehouseFilters,
  warehouseHoldingsFetch,
  warehouseHoldingsFetched,
  warehouseHoldingsFetchError,
  warehouseHoldingSaveStart,
  warehouseHoldingSaveStop,
  warehouseHoldingPatched,
  warehouseRoomsFetched,
  warehouseLossesFetch,
  warehouseLossesFetched,
  warehouseLossesFetchError,
  warehouseDetailOpened,
  warehouseDetailClosed,
  warehouseCredentialsFetch,
  warehouseCredentialsFetched,
  warehouseCredentialsFetchError,
} = warehouseSlice.actions;

export default warehouseSlice.reducer;
