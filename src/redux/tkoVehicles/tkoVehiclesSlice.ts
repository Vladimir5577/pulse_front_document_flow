import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { DEFAULT_TKO_VEHICLE_PAGE_SIZE } from '@/features/Tko/constants';
import type {
  TkoVehicleDetail,
  TkoVehicleFilters,
  TkoVehicleListApiResponse,
  TkoVehicleListItem,
  TkoVehicleSelection,
  TkoVehiclesState,
} from '@/types/features/tkoVehicles';

const DEFAULT_FILTERS: TkoVehicleFilters = {
  organizationId: '',
  status: '',
};

const initialState: TkoVehiclesState = {
  items: [],
  page: 1,
  pageSize: DEFAULT_TKO_VEHICLE_PAGE_SIZE,
  total: 0,
  filters: DEFAULT_FILTERS,
  loading: false,
  error: null,
  selectedVehicleId: null,
  detail: null,
  detailLoading: false,
  detailError: null,
  saveLoading: false,
  saveError: null,
};

function toListItem(detail: TkoVehicleDetail): TkoVehicleListItem {
  return {
    id: detail.id,
    license_number: detail.license_number,
    model: detail.model,
    type: detail.type,
    volume: detail.volume,
    compaction_ratio: detail.compaction_ratio,
    fuel_consumption_norm: detail.fuel_consumption_norm,
    planned_write_off: detail.planned_write_off,
    status: detail.status,
    status_label: detail.status_label,
    organization: detail.organization,
    driver: detail.driver,
  };
}

const tkoVehiclesSlice = createSlice({
  name: 'tkoVehicles',
  initialState,
  reducers: {
    tkoVehicleListFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    tkoVehicleListFetched: (
      state,
      action: PayloadAction<TkoVehicleListApiResponse>,
    ) => {
      state.loading = false;
      state.items = action.payload.items;
      state.page = action.payload.pagination.current_page;
      state.pageSize = action.payload.pagination.items_per_page;
      state.total = action.payload.pagination.total_items;
    },
    tkoVehicleListFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    tkoVehicleFiltersChanged: (
      state,
      action: PayloadAction<Partial<TkoVehicleFilters>>,
    ) => {
      state.filters = { ...state.filters, ...action.payload };
      state.page = 1;
    },
    tkoVehicleFiltersReset: (state) => {
      state.filters = DEFAULT_FILTERS;
      state.page = 1;
    },
    setSelectedTkoVehicle: (
      state,
      action: PayloadAction<TkoVehicleSelection>,
    ) => {
      const next = action.payload;
      state.selectedVehicleId = next;
      state.saveError = null;
      if (next == null || next === 'new') {
        state.detail = null;
        state.detailLoading = false;
        state.detailError = null;
        return;
      }
      if (state.detail?.id !== next) {
        state.detail = null;
        state.detailLoading = true;
        state.detailError = null;
      }
    },
    tkoVehicleDetailFetch: (state) => {
      state.detailLoading = true;
      state.detailError = null;
      state.detail = null;
    },
    tkoVehicleDetailFetched: (
      state,
      action: PayloadAction<TkoVehicleDetail>,
    ) => {
      if (
        typeof state.selectedVehicleId === 'number'
        && state.selectedVehicleId !== action.payload.id
      ) {
        return;
      }
      state.detailLoading = false;
      state.detail = action.payload;
    },
    tkoVehicleDetailFetchError: (state, action: PayloadAction<string>) => {
      state.detailLoading = false;
      state.detailError = action.payload;
    },
    resetTkoVehicleDetail: (state) => {
      state.detail = null;
      state.detailLoading = false;
      state.detailError = null;
    },
    tkoVehicleSave: (state) => {
      state.saveLoading = true;
      state.saveError = null;
    },
    tkoVehicleSaved: (state, action: PayloadAction<TkoVehicleDetail>) => {
      state.saveLoading = false;
      state.detail = action.payload;
      state.selectedVehicleId = action.payload.id;
      const listItem = toListItem(action.payload);
      const index = state.items.findIndex((item) => item.id === listItem.id);
      if (index >= 0) {
        state.items[index] = listItem;
      } else {
        state.items = [listItem, ...state.items];
        state.total += 1;
      }
    },
    tkoVehicleSaveError: (state, action: PayloadAction<string>) => {
      state.saveLoading = false;
      state.saveError = action.payload;
    },
    tkoVehicleDeleted: (state, action: PayloadAction<number>) => {
      state.items = state.items.filter((item) => item.id !== action.payload);
      state.total = Math.max(0, state.total - 1);
      if (state.selectedVehicleId === action.payload) {
        state.selectedVehicleId = null;
        state.detail = null;
        state.detailLoading = false;
        state.detailError = null;
      }
    },
    tkoVehicleAttachmentAdded: (
      state,
      action: PayloadAction<{
        vehicleId: number;
        attachment: TkoVehicleDetail['attachments']['vehicle'][number];
      }>,
    ) => {
      if (state.detail?.id !== action.payload.vehicleId) return;
      const { attachment } = action.payload;
      state.detail.attachments[attachment.context] = [
        attachment,
        ...state.detail.attachments[attachment.context],
      ];
    },
    tkoVehicleAttachmentRemoved: (
      state,
      action: PayloadAction<{
        vehicleId: number;
        attachmentId: number;
        context: 'vehicle' | 'internal';
      }>,
    ) => {
      if (state.detail?.id !== action.payload.vehicleId) return;
      const { attachmentId, context } = action.payload;
      state.detail.attachments[context] = state.detail.attachments[context].filter(
        (item) => item.id !== attachmentId,
      );
    },
  },
});

export const {
  tkoVehicleListFetch,
  tkoVehicleListFetched,
  tkoVehicleListFetchError,
  tkoVehicleFiltersChanged,
  tkoVehicleFiltersReset,
  setSelectedTkoVehicle,
  tkoVehicleDetailFetch,
  tkoVehicleDetailFetched,
  tkoVehicleDetailFetchError,
  resetTkoVehicleDetail,
  tkoVehicleSave,
  tkoVehicleSaved,
  tkoVehicleSaveError,
  tkoVehicleDeleted,
  tkoVehicleAttachmentAdded,
  tkoVehicleAttachmentRemoved,
} = tkoVehiclesSlice.actions;

export const {
  actions: tkoVehiclesActions,
  reducer: tkoVehiclesReducer,
} = tkoVehiclesSlice;
export default tkoVehiclesReducer;
