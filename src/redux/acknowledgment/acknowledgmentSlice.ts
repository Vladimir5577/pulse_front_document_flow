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
  documentRequestedId: null,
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
  adminDocumentRequestedId: null,
  adminDocumentLoading: false,
  adminDocumentError: null,

  previewDocument: null,
  previewDocumentRequestedId: null,
  previewDocumentLoading: false,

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

    ackDocumentFetch: (state, action: PayloadAction<number>) => {
      state.documentLoading = true;
      state.documentError = null;
      state.documentRequestedId = action.payload;
      // Карточку прошлого документа держать нельзя: панель подмешивает из неё
      // описание и файлы, пока новый ответ в пути.
      if (state.document && state.document.id !== action.payload) {
        state.document = null;
      }
    },
    ackDocumentFetched: (state, action: PayloadAction<AckDocument>) => {
      if (state.documentRequestedId !== action.payload.id) return;
      state.documentLoading = false;
      state.document = action.payload;
    },
    ackDocumentFetchError: (state, action: PayloadAction<{ id: number; message: string }>) => {
      if (state.documentRequestedId !== action.payload.id) return;
      state.documentLoading = false;
      state.documentError = action.payload.message;
      state.document = null;
    },
    ackDocumentCleared: (state) => {
      state.document = null;
      state.documentError = null;
      state.documentRequestedId = null;
    },

    ackStatusSet: (state, action: PayloadAction<AckDocument>) => {
      const doc = action.payload;
      if (state.document?.id === doc.id || state.documentRequestedId === doc.id) {
        state.document = doc;
      }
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

    ackAdminDocumentFetch: (state, action: PayloadAction<number>) => {
      state.adminDocumentLoading = true;
      state.adminDocumentError = null;
      state.adminDocumentRequestedId = action.payload;
      state.reportItems = [];
      state.reportTotal = 0;
      // Иначе список сотрудников и файлы прошлого документа видны под новым.
      if (state.adminDocument && state.adminDocument.id !== action.payload) {
        state.adminDocument = null;
      }
    },
    ackAdminDocumentFetched: (state, action: PayloadAction<AckDocument>) => {
      if (state.adminDocumentRequestedId !== action.payload.id) return;
      state.adminDocumentLoading = false;
      state.adminDocument = action.payload;
    },
    ackAdminDocumentFetchError: (state, action: PayloadAction<{ id: number; message: string }>) => {
      if (state.adminDocumentRequestedId !== action.payload.id) return;
      state.adminDocumentLoading = false;
      state.adminDocumentError = action.payload.message;
      state.adminDocument = null;
    },
    ackAdminDocumentCleared: (state) => {
      state.adminDocument = null;
      state.adminDocumentError = null;
      state.adminDocumentRequestedId = null;
      state.reportItems = [];
      state.reportTotal = 0;
    },
    ackPreviewDocumentFetch: (state, action: PayloadAction<number>) => {
      state.previewDocumentLoading = true;
      state.previewDocumentRequestedId = action.payload;
      if (state.previewDocument && state.previewDocument.id !== action.payload) {
        state.previewDocument = null;
      }
    },
    ackPreviewDocumentFetched: (state, action: PayloadAction<AckDocument>) => {
      if (state.previewDocumentRequestedId !== action.payload.id) return;
      state.previewDocumentLoading = false;
      state.previewDocument = action.payload;
    },
    ackPreviewDocumentFetchError: (state, action: PayloadAction<number>) => {
      if (state.previewDocumentRequestedId !== action.payload) return;
      state.previewDocumentLoading = false;
    },
    ackPreviewDocumentCleared: (state) => {
      state.previewDocument = null;
      state.previewDocumentRequestedId = null;
      state.previewDocumentLoading = false;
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
      const updatedId = state.adminDocument.id;
      state.adminDocument = {
        ...state.adminDocument,
        files,
        filesCount: files.length,
      };
      state.adminItems = state.adminItems.map((row) =>
        row.id === updatedId ? { ...row, filesCount: files.length } : row,
      );
    },
    ackAdminFileRemoved: (state, action: PayloadAction<number>) => {
      if (!state.adminDocument) return;
      const files = (state.adminDocument.files ?? []).filter((file) => file.id !== action.payload);
      const updatedId = state.adminDocument.id;
      state.adminDocument = {
        ...state.adminDocument,
        files,
        filesCount: files.length,
      };
      state.adminItems = state.adminItems.map((row) =>
        row.id === updatedId ? { ...row, filesCount: files.length } : row,
      );
    },

    ackReportFetch: (state) => {
      state.reportLoading = true;
    },
    ackReportFetched: (state, action: PayloadAction<AckReportResponse>) => {
      // Отчёт всегда про конкретный документ — под чужим его показывать нельзя.
      if (state.adminDocumentRequestedId !== action.payload.document.id) return;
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
  ackPreviewDocumentFetch,
  ackPreviewDocumentFetched,
  ackPreviewDocumentFetchError,
  ackPreviewDocumentCleared,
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
