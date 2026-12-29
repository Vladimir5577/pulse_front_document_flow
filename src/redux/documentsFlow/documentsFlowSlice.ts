import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from '@/config';
import {
  DEFAULT_INCOMING_FILTERS,
  DEFAULT_OUTGOING_FILTERS,
} from '@/types/features/documentsFlow';
import type {
  DocumentListItemDto,
  DocumentOrganizationTreeNodeDto,
  DocumentTypeDto,
  DocumentsFlowContextResponse,
  DocumentsFlowState,
  IncomingDocumentDetailResponse,
  IncomingDocumentsFilters,
  IncomingDocumentsListResponse,
  DocumentRecipientHistoryResponse,
  OutgoingDocumentDetailResponse,
  OutgoingDocumentsFilters,
  OutgoingDocumentsListResponse,
  DocumentsFlowPagination,
} from '@/types/features/documentsFlow';
import type { OrganizationListItem } from '@/types/features/organizations';

function shrinkDocumentsPagination(
  pagination: DocumentsFlowPagination | null,
  removed: number,
) {
  if (!pagination || removed <= 0) return;
  const total = Math.max(0, pagination.total_items - removed);
  const perPage = pagination.items_per_page || 1;
  pagination.total_items = total;
  pagination.total_pages = Math.max(1, Math.ceil(total / perPage));
}

const initialState: DocumentsFlowState = {
  documentTypes: {
    loading: false,
    error: null,
    items: null,
  },
  create: {
    submitting: false,
    error: null,
  },
  picker: {
    loading: false,
    error: null,
    loaded: false,
    context: null,
    orgTreeNodes: [],
  },
  senderOrganizations: {
    loading: false,
    loaded: false,
    items: [],
  },
  newIncomingCount: 0,
  inDocuments: {
    active: false,
    loading: false,
    error: null,
    items: [],
    pagination: null,
    page: DEFAULT_PAGE,
    pageSize: DEFAULT_PAGE_SIZE,
    filters: { ...DEFAULT_INCOMING_FILTERS },
    selectedDocumentId: null,
    closedDocumentId: null,
  },
  outDocuments: {
    loading: false,
    error: null,
    items: [],
    pagination: null,
    page: DEFAULT_PAGE,
    pageSize: DEFAULT_PAGE_SIZE,
    filters: { ...DEFAULT_OUTGOING_FILTERS },
    selectedDocumentId: null,
  },
  incomingDetail: {
    loading: false,
    error: null,
    data: null,
  },
  outgoingDetail: {
    loading: false,
    error: null,
    data: null,
  },
  outgoingQuickPreview: {
    loading: false,
    error: null,
    data: null,
  },
  documentHistory: {
    loading: false,
    error: null,
    data: null,
  },
};

const documentsFlowSlice = createSlice({
  name: 'documentsFlow',
  initialState,
  reducers: {
    documentTypesFetch: (state) => {
      state.documentTypes.loading = true;
      state.documentTypes.error = null;
    },
    documentTypesFetched: (state, action: PayloadAction<DocumentTypeDto[]>) => {
      state.documentTypes.loading = false;
      state.documentTypes.items = action.payload;
    },
    documentTypesFetchError: (state, action: PayloadAction<string>) => {
      state.documentTypes.loading = false;
      state.documentTypes.error = action.payload;
    },
    createDocumentStart: (state) => {
      state.create.submitting = true;
      state.create.error = null;
    },
    createDocumentSuccess: (state) => {
      state.create.submitting = false;
    },
    createDocumentError: (state, action: PayloadAction<string>) => {
      state.create.submitting = false;
      state.create.error = action.payload;
    },
    pickerDataFetch: (state) => {
      state.picker.loading = true;
      state.picker.error = null;
    },
    pickerDataFetched: (
      state,
      action: PayloadAction<{
        context: DocumentsFlowContextResponse;
        orgTreeNodes: DocumentOrganizationTreeNodeDto[];
      }>,
    ) => {
      state.picker.loading = false;
      state.picker.loaded = true;
      state.picker.context = action.payload.context;
      state.picker.orgTreeNodes = action.payload.orgTreeNodes;
    },
    pickerDataFetchError: (state, action: PayloadAction<string>) => {
      state.picker.loading = false;
      state.picker.error = action.payload;
    },
    senderOrganizationsFetch: (state) => {
      state.senderOrganizations.loading = true;
    },
    senderOrganizationsFetched: (state, action: PayloadAction<OrganizationListItem[]>) => {
      state.senderOrganizations.loading = false;
      state.senderOrganizations.loaded = true;
      state.senderOrganizations.items = action.payload;
    },
    senderOrganizationsFetchError: (state) => {
      state.senderOrganizations.loading = false;
    },
    incomingListActiveChanged: (state, action: PayloadAction<boolean>) => {
      state.inDocuments.active = action.payload;
      if (!action.payload) state.inDocuments.loading = false;
    },
    incomingListFetch: (state) => {
      state.inDocuments.loading = true;
      state.inDocuments.error = null;
    },
    incomingListFetched: (
      state,
      action: PayloadAction<{
        response: IncomingDocumentsListResponse;
        page: number;
        pageSize: number;
        filters: IncomingDocumentsFilters;
      }>,
    ) => {
      state.inDocuments.loading = false;
      state.inDocuments.error = null;
      state.inDocuments.items = action.payload.response.items;
      state.inDocuments.pagination = action.payload.response.pagination;
      state.inDocuments.page = action.payload.page;
      state.inDocuments.pageSize = action.payload.pageSize;
      state.inDocuments.filters = action.payload.filters;
    },
    incomingListFetchError: (state, action: PayloadAction<string>) => {
      state.inDocuments.loading = false;
      state.inDocuments.error = action.payload;
    },
    newIncomingCountFetched: (state, action: PayloadAction<number>) => {
      state.newIncomingCount = action.payload;
    },
    setIncomingFilters: (state, action: PayloadAction<Partial<IncomingDocumentsFilters>>) => {
      state.inDocuments.filters = { ...state.inDocuments.filters, ...action.payload };
    },
    setIncomingPage: (state, action: PayloadAction<number>) => {
      state.inDocuments.page = action.payload;
    },
    setIncomingSelectedDocument: (state, action: PayloadAction<number | null>) => {
      state.inDocuments.selectedDocumentId = action.payload;
    },
    patchIncomingListRecipientStatus: (
      state,
      action: PayloadAction<{
        documentId: number;
        recipientStatus?: string | null;
        recipientStatusLabel?: string | null;
        document?: DocumentListItemDto;
      }>,
    ) => {
      const item = state.inDocuments.items.find(
        (row) => row.document?.id === action.payload.documentId,
      );
      if (!item) return;

      if (action.payload.recipientStatus !== undefined) {
        item.recipientStatus = action.payload.recipientStatus;
      }
      if (action.payload.recipientStatusLabel !== undefined) {
        item.recipientStatusLabel = action.payload.recipientStatusLabel;
      }
      if (action.payload.document) {
        item.document = item.document
          ? { ...item.document, ...action.payload.document }
          : action.payload.document;
      }
    },
    outgoingListFetch: (state) => {
      state.outDocuments.loading = true;
      state.outDocuments.error = null;
    },
    outgoingListFetched: (
      state,
      action: PayloadAction<{
        response: OutgoingDocumentsListResponse;
        page: number;
        pageSize: number;
        filters: OutgoingDocumentsFilters;
      }>,
    ) => {
      state.outDocuments.loading = false;
      state.outDocuments.items = action.payload.response.items;
      state.outDocuments.pagination = action.payload.response.pagination;
      state.outDocuments.page = action.payload.page;
      state.outDocuments.pageSize = action.payload.pageSize;
      state.outDocuments.filters = action.payload.filters;
    },
    outgoingListFetchError: (state, action: PayloadAction<string>) => {
      state.outDocuments.loading = false;
      state.outDocuments.error = action.payload;
    },
    setOutgoingFilters: (state, action: PayloadAction<Partial<OutgoingDocumentsFilters>>) => {
      state.outDocuments.filters = { ...state.outDocuments.filters, ...action.payload };
    },
    setOutgoingPage: (state, action: PayloadAction<number>) => {
      state.outDocuments.page = action.payload;
    },
    setOutgoingSelectedDocument: (state, action: PayloadAction<number | null>) => {
      state.outDocuments.selectedDocumentId = action.payload;
    },
    patchOutgoingListDocument: (state, action: PayloadAction<{ document: DocumentListItemDto }>) => {
      const { document } = action.payload;
      const index = state.outDocuments.items.findIndex((item) => item.id === document.id);
      if (index === -1) return;

      state.outDocuments.items[index] = { ...state.outDocuments.items[index], ...document };
    },
    removeOutgoingListDocument: (state, action: PayloadAction<number>) => {
      const next = state.outDocuments.items.filter((item) => item.id !== action.payload);
      if (next.length === state.outDocuments.items.length) return;
      state.outDocuments.items = next;
      shrinkDocumentsPagination(state.outDocuments.pagination, 1);
    },
    markIncomingDocumentMissing: (state, action: PayloadAction<number>) => {
      const id = action.payload;
      state.inDocuments.closedDocumentId = id;
      const next = state.inDocuments.items.filter((row) => row.document?.id !== id);
      const removed = state.inDocuments.items.length - next.length;
      if (removed > 0) {
        state.inDocuments.items = next;
        shrinkDocumentsPagination(state.inDocuments.pagination, removed);
      }
      state.incomingDetail.loading = false;
      state.incomingDetail.error = null;
      state.incomingDetail.data = null;
    },
    clearIncomingDocumentMissing: (state) => {
      state.inDocuments.closedDocumentId = null;
    },
    removeIncomingExecutorRow: (state, action: PayloadAction<number>) => {
      const next = state.inDocuments.items.filter(
        (row) => !(row.document?.id === action.payload && row.role === 'executor'),
      );
      const removed = state.inDocuments.items.length - next.length;
      if (removed === 0) return;
      state.inDocuments.items = next;
      shrinkDocumentsPagination(state.inDocuments.pagination, removed);
    },
    incomingDetailFetch: (state) => {
      state.incomingDetail.loading = true;
      state.incomingDetail.error = null;
    },
    incomingDetailFetched: (state, action: PayloadAction<IncomingDocumentDetailResponse>) => {
      state.incomingDetail.loading = false;
      state.incomingDetail.data = action.payload;
    },
    incomingDetailFetchError: (state, action: PayloadAction<string>) => {
      state.incomingDetail.loading = false;
      state.incomingDetail.error = action.payload;
    },
    resetIncomingDetail: (state) => {
      state.incomingDetail.loading = false;
      state.incomingDetail.error = null;
      state.incomingDetail.data = null;
    },
    outgoingDetailFetch: (state) => {
      state.outgoingDetail.loading = true;
      state.outgoingDetail.error = null;
    },
    outgoingDetailFetched: (state, action: PayloadAction<OutgoingDocumentDetailResponse>) => {
      state.outgoingDetail.loading = false;
      state.outgoingDetail.data = action.payload;
    },
    outgoingDetailFetchError: (state, action: PayloadAction<string>) => {
      state.outgoingDetail.loading = false;
      state.outgoingDetail.error = action.payload;
    },
    resetOutgoingDetail: (state) => {
      state.outgoingDetail.loading = false;
      state.outgoingDetail.error = null;
      state.outgoingDetail.data = null;
    },
    outgoingQuickPreviewFetch: (state) => {
      state.outgoingQuickPreview.loading = true;
      state.outgoingQuickPreview.error = null;
      state.outgoingQuickPreview.data = null;
    },
    outgoingQuickPreviewFetched: (
      state,
      action: PayloadAction<OutgoingDocumentDetailResponse>,
    ) => {
      state.outgoingQuickPreview.loading = false;
      state.outgoingQuickPreview.data = action.payload;
    },
    outgoingQuickPreviewFetchError: (state, action: PayloadAction<string>) => {
      state.outgoingQuickPreview.loading = false;
      state.outgoingQuickPreview.error = action.payload;
    },
    resetOutgoingQuickPreview: (state) => {
      state.outgoingQuickPreview.loading = false;
      state.outgoingQuickPreview.error = null;
      state.outgoingQuickPreview.data = null;
    },
    documentHistoryFetch: (state) => {
      state.documentHistory.loading = true;
      state.documentHistory.error = null;
    },
    documentHistoryFetched: (state, action: PayloadAction<DocumentRecipientHistoryResponse>) => {
      state.documentHistory.loading = false;
      state.documentHistory.data = action.payload;
    },
    documentHistoryFetchError: (state, action: PayloadAction<string>) => {
      state.documentHistory.loading = false;
      state.documentHistory.error = action.payload;
    },
    resetDocumentHistory: (state) => {
      state.documentHistory.loading = false;
      state.documentHistory.error = null;
      state.documentHistory.data = null;
    },
  },
});

export const {
  documentTypesFetch,
  documentTypesFetched,
  documentTypesFetchError,
  createDocumentStart,
  createDocumentSuccess,
  createDocumentError,
  pickerDataFetch,
  pickerDataFetched,
  pickerDataFetchError,
  senderOrganizationsFetch,
  senderOrganizationsFetched,
  senderOrganizationsFetchError,
  incomingListActiveChanged,
  incomingListFetch,
  incomingListFetched,
  incomingListFetchError,
  newIncomingCountFetched,
  setIncomingFilters,
  setIncomingPage,
  setIncomingSelectedDocument,
  patchIncomingListRecipientStatus,
  outgoingListFetch,
  outgoingListFetched,
  outgoingListFetchError,
  setOutgoingFilters,
  setOutgoingPage,
  setOutgoingSelectedDocument,
  patchOutgoingListDocument,
  removeOutgoingListDocument,
  markIncomingDocumentMissing,
  clearIncomingDocumentMissing,
  removeIncomingExecutorRow,
  incomingDetailFetch,
  incomingDetailFetched,
  incomingDetailFetchError,
  resetIncomingDetail,
  outgoingDetailFetch,
  outgoingDetailFetched,
  outgoingDetailFetchError,
  resetOutgoingDetail,
  outgoingQuickPreviewFetch,
  outgoingQuickPreviewFetched,
  outgoingQuickPreviewFetchError,
  resetOutgoingQuickPreview,
  documentHistoryFetch,
  documentHistoryFetched,
  documentHistoryFetchError,
  resetDocumentHistory,
} = documentsFlowSlice.actions;

export const documentsFlowReducer = documentsFlowSlice.reducer;

export default documentsFlowReducer;
