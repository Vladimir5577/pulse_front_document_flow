import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { ACK_ADMIN_PAGE_SIZE, ACK_MY_HISTORY_PAGE_SIZE, ACK_REPORT_PAGE_SIZE } from '@/features/Acknowledgment/constants';
import type {
  AckCategory,
  AckDocument,
  AckFile,
  AckListResponse,
  AckReportResponse,
  AcknowledgmentState,
} from '@/types/features/acknowledgment';

const initialState: AcknowledgmentState = {
  pendingCount: 0,
  selectedDocumentId: null,
  adminSelectedDocumentId: null,

  myItems: [],
  myTotal: 0,
  myPage: 1,
  myLimit: ACK_MY_HISTORY_PAGE_SIZE,
  myLoading: false,
  myError: null,

  document: null,
  documentLoading: false,
  documentError: null,

  categories: [],
  categoriesLoading: false,

  adminItems: [],
  adminTotal: 0,
  adminPage: 1,
  adminLimit: ACK_ADMIN_PAGE_SIZE,
  adminLoading: false,
  adminError: null,

  adminDocument: null,
  adminDocumentLoading: false,
  adminDocumentError: null,

  reportItems: [],
  reportTotal: 0,
  reportPage: 1,
  reportLimit: ACK_REPORT_PAGE_SIZE,
  reportLoading: false,

  actionLoading: false,
};

const replaceAdminItem = (state: AcknowledgmentState, doc: AckDocument): void => {
  state.adminItems = state.adminItems.map((row) => (row.id === doc.id ? { ...row, ...doc } : row));
  if (state.adminDocument?.id === doc.id) {
    state.adminDocument = { ...state.adminDocument, ...doc };
  }
};

const acknowledgmentSlice = createSlice({
  name: 'acknowledgment',
  initialState,
  reducers: {
    ackPendingCountFetched: (state, action: PayloadAction<number>) => {
      state.pendingCount = action.payload;
    },
    setAckSelectedDocument: (state, action: PayloadAction<number | null>) => {
      state.selectedDocumentId = action.payload;
    },
    setAckAdminSelectedDocument: (state, action: PayloadAction<number | null>) => {
      state.adminSelectedDocumentId = action.payload;
    },

    ackMyFetch: (state) => {
      state.myLoading = true;
      state.myError = null;
    },
    ackMyFetched: (state, action: PayloadAction<AckListResponse>) => {
      state.myLoading = false;
      state.myItems = action.payload.items;
      state.myTotal = action.payload.total;
      state.myPage = action.payload.page ?? 1;
      state.myLimit = action.payload.limit ?? ACK_MY_HISTORY_PAGE_SIZE;
    },
    ackMyFetchError: (state, action: PayloadAction<string>) => {
      state.myLoading = false;
      state.myError = action.payload;
    },

    ackDocumentFetch: (state) => {
      state.documentLoading = true;
      state.documentError = null;
    },
    ackDocumentFetched: (state, action: PayloadAction<AckDocument>) => {
      state.documentLoading = false;
      state.document = action.payload;
    },
    ackDocumentFetchError: (state, action: PayloadAction<string>) => {
      state.documentLoading = false;
      state.documentError = action.payload;
      state.document = null;
    },
    ackDocumentCleared: (state) => {
      state.document = null;
      state.documentError = null;
    },

    ackStatusSet: (state, action: PayloadAction<AckDocument>) => {
      const doc = action.payload;
      state.document = doc;
      state.actionLoading = false;
      const isFinal = doc.myStatus === 'ACKNOWLEDGED' || doc.myStatus === 'DISAGREED';
      if (isFinal) {
        const wasPending = state.myItems.some((row) => row.id === doc.id);
        state.myItems = state.myItems.filter((row) => row.id !== doc.id);
        if (wasPending) {
          state.myTotal = Math.max(0, state.myTotal - 1);
          state.pendingCount = Math.max(0, state.pendingCount - 1);
        }
      } else {
        state.myItems = state.myItems.map((row) => (row.id === doc.id ? doc : row));
      }
    },

    ackCategoriesFetch: (state) => {
      state.categoriesLoading = true;
    },
    ackCategoriesFetched: (state, action: PayloadAction<AckCategory[]>) => {
      state.categoriesLoading = false;
      state.categories = action.payload;
    },
    ackCategoriesFetchError: (state) => {
      state.categoriesLoading = false;
    },

    ackAdminListFetch: (state) => {
      state.adminLoading = true;
      state.adminError = null;
    },
    ackAdminListFetched: (state, action: PayloadAction<AckListResponse>) => {
      state.adminLoading = false;
      state.adminItems = action.payload.items;
      state.adminTotal = action.payload.total;
      state.adminPage = action.payload.page ?? 1;
      state.adminLimit = action.payload.limit ?? ACK_ADMIN_PAGE_SIZE;
    },
    ackAdminListFetchError: (state, action: PayloadAction<string>) => {
      state.adminLoading = false;
      state.adminError = action.payload;
    },

    ackAdminDocumentFetch: (state) => {
      state.adminDocumentLoading = true;
      state.adminDocumentError = null;
      state.reportItems = [];
      state.reportTotal = 0;
    },
    ackAdminDocumentFetched: (state, action: PayloadAction<AckDocument>) => {
      state.adminDocumentLoading = false;
      state.adminDocument = action.payload;
    },
    ackAdminDocumentFetchError: (state, action: PayloadAction<string>) => {
      state.adminDocumentLoading = false;
      state.adminDocumentError = action.payload;
      state.adminDocument = null;
    },
    ackAdminDocumentCleared: (state) => {
      state.adminDocument = null;
      state.adminDocumentError = null;
      state.reportItems = [];
      state.reportTotal = 0;
    },
    ackAdminDocumentReplaced: (state, action: PayloadAction<AckDocument>) => {
      replaceAdminItem(state, action.payload);
      state.actionLoading = false;
    },
    ackAdminDocumentRemoved: (state, action: PayloadAction<number>) => {
      state.adminItems = state.adminItems.filter((row) => row.id !== action.payload);
      state.adminTotal = Math.max(0, state.adminTotal - 1);
      if (state.adminDocument?.id === action.payload) {
        state.adminDocument = null;
      }
      if (state.adminSelectedDocumentId === action.payload) {
        state.adminSelectedDocumentId = null;
      }
      state.actionLoading = false;
    },
    ackAdminFileAdded: (state, action: PayloadAction<AckFile>) => {
      if (!state.adminDocument) return;
      const files = [...(state.adminDocument.files ?? []), action.payload];
      state.adminDocument = {
        ...state.adminDocument,
        files,
        filesCount: files.length,
      };
    },
    ackAdminFileRemoved: (state, action: PayloadAction<number>) => {
      if (!state.adminDocument) return;
      const files = (state.adminDocument.files ?? []).filter((file) => file.id !== action.payload);
      state.adminDocument = {
        ...state.adminDocument,
        files,
        filesCount: files.length,
      };
    },

    ackReportFetch: (state) => {
      state.reportLoading = true;
    },
    ackReportFetched: (state, action: PayloadAction<AckReportResponse>) => {
      state.reportLoading = false;
      state.reportItems = action.payload.items;
      state.reportTotal = action.payload.total;
      state.reportPage = action.payload.page;
      state.reportLimit = action.payload.limit;
      if (state.adminDocument) {
        const prev = state.adminDocument;
        const next = action.payload.document;
        state.adminDocument = {
          ...prev,
          ...next,
          files: next.files ?? prev.files,
          description: next.description ?? prev.description,
        };
      }
    },
    ackReportFetchError: (state) => {
      state.reportLoading = false;
    },

    ackAction: (state) => {
      state.actionLoading = true;
    },
    ackActionDone: (state) => {
      state.actionLoading = false;
    },
  },
});

export const {
  ackPendingCountFetched,
  setAckSelectedDocument,
  setAckAdminSelectedDocument,
  ackMyFetch,
  ackMyFetched,
  ackMyFetchError,
  ackDocumentFetch,
  ackDocumentFetched,
  ackDocumentFetchError,
  ackDocumentCleared,
  ackStatusSet,
  ackCategoriesFetch,
  ackCategoriesFetched,
  ackCategoriesFetchError,
  ackAdminListFetch,
  ackAdminListFetched,
  ackAdminListFetchError,
  ackAdminDocumentFetch,
  ackAdminDocumentFetched,
  ackAdminDocumentFetchError,
  ackAdminDocumentCleared,
  ackAdminDocumentReplaced,
  ackAdminDocumentRemoved,
  ackAdminFileAdded,
  ackAdminFileRemoved,
  ackReportFetch,
  ackReportFetched,
  ackReportFetchError,
  ackAction,
  ackActionDone,
} = acknowledgmentSlice.actions;

export default acknowledgmentSlice.reducer;
