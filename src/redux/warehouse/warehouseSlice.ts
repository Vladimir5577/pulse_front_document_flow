import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  WarehouseCredential,
  WarehouseFilters,
  WarehouseHolding,
  WarehouseItem,
  WarehouseItemFilters,
  WarehouseLossRow,
  WarehousePagination,
  WarehouseState,
  WarehouseStorage,
  WarehouseSummaryFilters,
  WarehouseSummaryRow,
  WarehouseTabId,
  WarehouseToRotateRow,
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
  items: {
    rows: [],
    pagination: null,
    offset: 0,
    filters: {
      search: '',
      area: '',
      onlyUnallocated: false,
      onlyLosses: false,
    },
    loading: false,
    error: null,
  },
  warehouses: {
    rows: [],
    loading: false,
    error: null,
  },
  summary: {
    rows: [],
    pagination: null,
    offset: 0,
    filters: {
      search: '',
      area: '',
    },
    loading: false,
    error: null,
  },
  toRotate: {
    rows: [],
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
    /**
     * Доступ после создания или правки.
     * ⚠ В payload приезжает ответ бэкенда, в котором секрета нет по построению.
     * Отправленный `secret` сюда не попадает и попасть не должен.
     */
    warehouseCredentialSaved: (state, action: PayloadAction<WarehouseCredential>) => {
      // Список доступов принадлежит ОДНОЙ открытой позиции. Без этой проверки
      // доступ, заведённый для другой позиции, дописался бы в чужую техкарту
      // и выглядел бы там как настоящий.
      if (action.payload.holdingId !== state.detail.holdingId) {
        return;
      }
      const index = state.detail.credentials.findIndex((row) => row.id === action.payload.id);
      if (index !== -1) {
        state.detail.credentials[index] = action.payload;
        return;
      }
      state.detail.credentials.push(action.payload);
    },
    /**
     * Доступ действительно удалён.
     * ⚠ Только для случая, когда бэкенд вернул 204. Затёртый доступ
     * (`wiped: true`) остаётся в списке надгробием ради журнала просмотров,
     * и выбрасывать его отсюда нельзя — доступ существует, просто без секрета.
     */
    warehouseCredentialRemoved: (state, action: PayloadAction<number>) => {
      state.detail.credentials = state.detail.credentials.filter(
        (row) => row.id !== action.payload,
      );
    },

    setWarehouseItemFilters: (state, action: PayloadAction<Partial<WarehouseItemFilters>>) => {
      state.items.filters = { ...state.items.filters, ...action.payload };
      // Смена условий — другой список: смещение прежнего к нему не относится.
      state.items.offset = 0;
    },
    warehouseItemsFetch: (state) => {
      state.items.loading = true;
      state.items.error = null;
    },
    warehouseItemsFetched: (
      state,
      action: PayloadAction<{
        rows: WarehouseItem[];
        pagination: WarehousePagination | null;
        offset: number;
      }>,
    ) => {
      state.items.loading = false;
      state.items.rows = action.payload.rows;
      state.items.pagination = action.payload.pagination;
      state.items.offset = action.payload.offset;
    },
    warehouseItemsFetchError: (state, action: PayloadAction<string>) => {
      state.items.loading = false;
      state.items.error = action.payload;
    },
    /**
     * Позиция после PATCH. Из списка не выбрасываем, даже если она перестала
     * подходить под текущий фильтр: оператор только что её правил и должен
     * видеть результат, а не исчезновение строки из-под курсора.
     */
    warehouseItemPatched: (state, action: PayloadAction<WarehouseItem>) => {
      const index = state.items.rows.findIndex((row) => row.id === action.payload.id);
      if (index !== -1) {
        state.items.rows[index] = action.payload;
      }
    },

    warehouseStoragesFetch: (state) => {
      state.warehouses.loading = true;
      state.warehouses.error = null;
    },
    warehouseStoragesFetched: (state, action: PayloadAction<WarehouseStorage[]>) => {
      state.warehouses.loading = false;
      state.warehouses.rows = action.payload;
    },
    warehouseStoragesFetchError: (state, action: PayloadAction<string>) => {
      state.warehouses.loading = false;
      state.warehouses.error = action.payload;
    },
    /**
     * Склад после создания или правки. Создание дописывает строку в конец,
     * а не перезапрашивает список: справочник маленький, а лишний запрос
     * увёл бы только что заведённый склад из поля зрения при сортировке.
     */
    warehouseStorageSaved: (state, action: PayloadAction<WarehouseStorage>) => {
      const index = state.warehouses.rows.findIndex((row) => row.id === action.payload.id);
      if (index !== -1) {
        state.warehouses.rows[index] = action.payload;
        return;
      }
      state.warehouses.rows.push(action.payload);
    },

    setWarehouseSummaryFilters: (
      state,
      action: PayloadAction<Partial<WarehouseSummaryFilters>>,
    ) => {
      state.summary.filters = { ...state.summary.filters, ...action.payload };
      state.summary.offset = 0;
    },
    warehouseSummaryFetch: (state) => {
      state.summary.loading = true;
      state.summary.error = null;
    },
    warehouseSummaryFetched: (
      state,
      action: PayloadAction<{
        rows: WarehouseSummaryRow[];
        pagination: WarehousePagination | null;
        offset: number;
      }>,
    ) => {
      state.summary.loading = false;
      state.summary.rows = action.payload.rows;
      state.summary.pagination = action.payload.pagination;
      state.summary.offset = action.payload.offset;
    },
    warehouseSummaryFetchError: (state, action: PayloadAction<string>) => {
      state.summary.loading = false;
      state.summary.error = action.payload;
    },

    warehouseToRotateFetch: (state) => {
      state.toRotate.loading = true;
      state.toRotate.error = null;
    },
    warehouseToRotateFetched: (state, action: PayloadAction<WarehouseToRotateRow[]>) => {
      state.toRotate.loading = false;
      state.toRotate.rows = action.payload;
    },
    warehouseToRotateFetchError: (state, action: PayloadAction<string>) => {
      state.toRotate.loading = false;
      state.toRotate.error = action.payload;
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
  warehouseCredentialSaved,
  warehouseCredentialRemoved,
  setWarehouseItemFilters,
  warehouseItemsFetch,
  warehouseItemsFetched,
  warehouseItemsFetchError,
  warehouseItemPatched,
  warehouseStoragesFetch,
  warehouseStoragesFetched,
  warehouseStoragesFetchError,
  warehouseStorageSaved,
  setWarehouseSummaryFilters,
  warehouseSummaryFetch,
  warehouseSummaryFetched,
  warehouseSummaryFetchError,
  warehouseToRotateFetch,
  warehouseToRotateFetched,
  warehouseToRotateFetchError,
} = warehouseSlice.actions;

export default warehouseSlice.reducer;
