import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { DEFAULT_CITIZEN_APPEAL_PAGE_SIZE } from '@/features/CitizenAppeals/constants';
import type {
  CallRecordsResponse,
  CallsStatsDepartment,
  CallsStatsQuerySnapshot,
  CallsStatsReport,
  CitizenAppealDetail,
  CitizenAppealFilters,
  CitizenAppealListApiResponse,
  CitizenAppealSort,
  CitizenAppealsCallRecordsState,
  CitizenAppealsCallsStatsState,
  CitizenAppealsState,
} from '@/types/features/citizenAppeals';

const DEFAULT_FILTERS: CitizenAppealFilters = {
  search: '',
  status: '',
  city: '',
  appealType: '',
  dateFrom: '',
  dateTo: '',
};

const DEFAULT_SORT: CitizenAppealSort = { field: 'id', order: 'desc' };

const INITIAL_CALLS_STATS: CitizenAppealsCallsStatsState = {
  departments: [],
  departmentsLoading: false,
  departmentsLoaded: false,
  departmentsError: null,
  dateFrom: '',
  dateTo: '',
  selectedCodes: null,
  report: null,
  lastQuery: null,
  loading: false,
  error: null,
};

const INITIAL_CALL_RECORDS: CitizenAppealsCallRecordsState = {
  date: '',
  number: '',
  data: null,
  loading: false,
  error: null,
};

const initialState: CitizenAppealsState = {
  items: [],
  page: 1,
  pageSize: DEFAULT_CITIZEN_APPEAL_PAGE_SIZE,
  total: 0,
  newAppealsCount: 0,
  filters: DEFAULT_FILTERS,
  sort: DEFAULT_SORT,
  loading: false,
  error: null,
  selectedAppealId: null,
  detail: null,
  detailLoading: false,
  detailError: null,
  updateLoading: false,
  callsStats: INITIAL_CALLS_STATS,
  callRecords: INITIAL_CALL_RECORDS,
};

const citizenAppealsSlice = createSlice({
  name: 'citizenAppeals',
  initialState,
  reducers: {
    citizenAppealListFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    citizenAppealListFetched: (state, action: PayloadAction<CitizenAppealListApiResponse>) => {
      state.loading = false;
      state.items = action.payload.items;
      state.page = action.payload.pagination.page;
      state.pageSize = action.payload.pagination.limit;
      state.total = action.payload.pagination.total;
      state.newAppealsCount = action.payload.newAppealsCount;
    },
    citizenAppealListFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    citizenAppealFiltersChanged: (state, action: PayloadAction<Partial<CitizenAppealFilters>>) => {
      state.filters = { ...state.filters, ...action.payload };
      state.page = 1;
    },
    citizenAppealFiltersReset: (state) => {
      state.filters = DEFAULT_FILTERS;
      state.sort = DEFAULT_SORT;
      state.page = 1;
    },
    citizenAppealSortChanged: (
      state,
      action: PayloadAction<CitizenAppealSort>,
    ) => {
      state.sort = action.payload;
      state.page = 1;
    },
    setSelectedCitizenAppeal: (state, action: PayloadAction<number | null>) => {
      const next = action.payload;
      state.selectedAppealId = next;
      // Drop stale detail synchronously on select, otherwise the panel paints the previous appeal.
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
    citizenAppealDetailFetch: (state) => {
      state.detailLoading = true;
      state.detailError = null;
      state.detail = null;
    },
    citizenAppealDetailFetched: (state, action: PayloadAction<CitizenAppealDetail>) => {
      // Ignore late responses after the user already switched selection.
      if (state.selectedAppealId !== action.payload.id) return;
      state.detailLoading = false;
      state.detail = action.payload;
    },
    citizenAppealDetailFetchError: (state, action: PayloadAction<string>) => {
      state.detailLoading = false;
      state.detailError = action.payload;
    },
    resetCitizenAppealDetail: (state) => {
      state.detail = null;
      state.detailLoading = false;
      state.detailError = null;
    },
    citizenAppealUpdate: (state) => {
      state.updateLoading = true;
    },
    citizenAppealUpdated: (state, action: PayloadAction<CitizenAppealDetail>) => {
      state.updateLoading = false;
      const prevStatus =
        state.detail?.id === action.payload.id
          ? state.detail.status
          : state.items.find((item) => item.id === action.payload.id)?.status;
      const nextStatus = action.payload.status;
      if (prevStatus === 'new' && nextStatus !== 'new') {
        state.newAppealsCount = Math.max(0, state.newAppealsCount - 1);
      } else if (prevStatus && prevStatus !== 'new' && nextStatus === 'new') {
        state.newAppealsCount += 1;
      }
      state.detail = action.payload;
      state.items = state.items.map((item) =>
        item.id === action.payload.id
          ? {
            ...item,
            status: action.payload.status,
            statusLabel: action.payload.statusLabel,
          }
          : item,
      );
    },
    citizenAppealUpdateError: (state) => {
      state.updateLoading = false;
    },
    callsStatsPeriodChanged: (
      state,
      action: PayloadAction<{ dateFrom: string; dateTo: string }>,
    ) => {
      state.callsStats.dateFrom = action.payload.dateFrom;
      state.callsStats.dateTo = action.payload.dateTo;
      state.callsStats.error = null;
    },
    callsStatsSelectedCodesChanged: (
      state,
      action: PayloadAction<string[] | null>,
    ) => {
      state.callsStats.selectedCodes = action.payload;
      state.callsStats.error = null;
    },
    callsStatsDepartmentsFetch: (state) => {
      state.callsStats.departmentsLoading = true;
      state.callsStats.departmentsError = null;
    },
    callsStatsDepartmentsFetched: (
      state,
      action: PayloadAction<CallsStatsDepartment[]>,
    ) => {
      state.callsStats.departmentsLoading = false;
      state.callsStats.departmentsLoaded = true;
      state.callsStats.departments = action.payload;
    },
    callsStatsDepartmentsFetchError: (state, action: PayloadAction<string>) => {
      state.callsStats.departmentsLoading = false;
      state.callsStats.departmentsError = action.payload;
    },
    callsStatsReportFetch: (state) => {
      state.callsStats.loading = true;
      state.callsStats.error = null;
    },
    callsStatsReportFetched: (
      state,
      action: PayloadAction<{
        report: CallsStatsReport;
        query: CallsStatsQuerySnapshot;
      }>,
    ) => {
      state.callsStats.loading = false;
      state.callsStats.report = action.payload.report;
      state.callsStats.lastQuery = action.payload.query;
    },
    callsStatsReportFetchError: (state, action: PayloadAction<string>) => {
      state.callsStats.loading = false;
      state.callsStats.error = action.payload;
    },
    callRecordsParamsChanged: (
      state,
      action: PayloadAction<{ date?: string; number?: string }>,
    ) => {
      if (action.payload.date !== undefined) {
        state.callRecords.date = action.payload.date;
      }
      if (action.payload.number !== undefined) {
        state.callRecords.number = action.payload.number;
      }
      state.callRecords.error = null;
    },
    callRecordsFetch: (state) => {
      state.callRecords.loading = true;
      state.callRecords.error = null;
      state.callRecords.data = null;
    },
    callRecordsFetched: (state, action: PayloadAction<CallRecordsResponse>) => {
      state.callRecords.loading = false;
      state.callRecords.data = action.payload;
    },
    callRecordsFetchError: (state, action: PayloadAction<string>) => {
      state.callRecords.loading = false;
      state.callRecords.error = action.payload;
    },
  },
});

export const {
  citizenAppealListFetch,
  citizenAppealListFetched,
  citizenAppealListFetchError,
  citizenAppealFiltersChanged,
  citizenAppealFiltersReset,
  citizenAppealSortChanged,
  setSelectedCitizenAppeal,
  citizenAppealDetailFetch,
  citizenAppealDetailFetched,
  citizenAppealDetailFetchError,
  resetCitizenAppealDetail,
  citizenAppealUpdate,
  citizenAppealUpdated,
  citizenAppealUpdateError,
  callsStatsPeriodChanged,
  callsStatsSelectedCodesChanged,
  callsStatsDepartmentsFetch,
  callsStatsDepartmentsFetched,
  callsStatsDepartmentsFetchError,
  callsStatsReportFetch,
  callsStatsReportFetched,
  callsStatsReportFetchError,
  callRecordsParamsChanged,
  callRecordsFetch,
  callRecordsFetched,
  callRecordsFetchError,
} = citizenAppealsSlice.actions;

export default citizenAppealsSlice.reducer;
