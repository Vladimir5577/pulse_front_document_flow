import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { DEFAULT_CONTRACT_APPLICATION_PAGE_SIZE } from '@/features/ContractApplications/constants';
import type {
  ContractApplicationDetail,
  ContractApplicationFilters,
  ContractApplicationListApiResponse,
  ContractApplicationsState,
} from '@/types/features/contractApplications';

const DEFAULT_FILTERS: ContractApplicationFilters = {
  search: '',
  status: '',
  consumerType: '',
  dateFrom: '',
  dateTo: '',
};

const initialState: ContractApplicationsState = {
  items: [],
  page: 1,
  pageSize: DEFAULT_CONTRACT_APPLICATION_PAGE_SIZE,
  total: 0,
  filters: DEFAULT_FILTERS,
  loading: false,
  error: null,
  selectedApplicationId: null,
  detail: null,
  detailLoading: false,
  detailError: null,
  updateLoading: false,
  updateError: null,
};

const contractApplicationsSlice = createSlice({
  name: 'contractApplications',
  initialState,
  reducers: {
    contractApplicationListFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    contractApplicationListFetched: (
      state,
      action: PayloadAction<ContractApplicationListApiResponse>,
    ) => {
      state.loading = false;
      state.items = action.payload.items;
      state.page = action.payload.pagination.page;
      state.pageSize = action.payload.pagination.limit;
      state.total = action.payload.pagination.total;
    },
    contractApplicationListFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    contractApplicationFiltersChanged: (
      state,
      action: PayloadAction<Partial<ContractApplicationFilters>>,
    ) => {
      state.filters = { ...state.filters, ...action.payload };
      state.page = 1;
    },
    contractApplicationFiltersReset: (state) => {
      state.filters = DEFAULT_FILTERS;
      state.page = 1;
    },
    setSelectedApplication: (state, action: PayloadAction<number | null>) => {
      const next = action.payload;
      state.selectedApplicationId = next;
      if (next == null) {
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
    contractApplicationDetailFetch: (state) => {
      state.detailLoading = true;
      state.detailError = null;
      state.detail = null;
    },
    contractApplicationDetailFetched: (
      state,
      action: PayloadAction<ContractApplicationDetail>,
    ) => {
      if (
        state.selectedApplicationId != null
        && state.selectedApplicationId !== action.payload.id
      ) {
        return;
      }
      state.detailLoading = false;
      state.detail = action.payload;
    },
    contractApplicationDetailFetchError: (
      state,
      action: PayloadAction<string>,
    ) => {
      state.detailLoading = false;
      state.detailError = action.payload;
    },
    resetContractApplicationDetail: (state) => {
      state.detail = null;
      state.detailLoading = false;
      state.detailError = null;
    },
    contractApplicationUpdate: (state) => {
      state.updateLoading = true;
      state.updateError = null;
    },
    contractApplicationUpdated: (
      state,
      action: PayloadAction<ContractApplicationDetail>,
    ) => {
      state.updateLoading = false;
      if (state.selectedApplicationId === action.payload.id) {
        state.detail = action.payload;
      }
      state.items = state.items.map((item) =>
        item.id === action.payload.id
          ? {
            ...item,
            status: action.payload.status,
            statusLabel: action.payload.statusLabel,
          } : item,
      );
    },
    contractApplicationUpdateError: (state, action: PayloadAction<string>) => {
      state.updateLoading = false;
      state.updateError = action.payload;
    },
  },
});

export const {
  contractApplicationListFetch,
  contractApplicationListFetched,
  contractApplicationListFetchError,
  contractApplicationFiltersChanged,
  contractApplicationFiltersReset,
  setSelectedApplication,
  contractApplicationDetailFetch,
  contractApplicationDetailFetched,
  contractApplicationDetailFetchError,
  resetContractApplicationDetail,
  contractApplicationUpdate,
  contractApplicationUpdated,
  contractApplicationUpdateError,
} = contractApplicationsSlice.actions;

export const {
  actions: contractApplicationsActions,
  reducer: contractApplicationsReducer,
} = contractApplicationsSlice;
export default contractApplicationsReducer;
