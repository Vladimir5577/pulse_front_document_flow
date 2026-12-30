import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from '@/config';
import { effectiveTextFilter } from '@/features/DocumentsFlow/documentsFlowFilters';
import { apiFetch } from '@/lib/api';
import { documentsFlowUrl } from '@/features/DocumentsFlow/documentsFlowApi';
import type {
  CreateDocumentRequest,
  CreateDocumentResponse,
  DocumentOrganizationTreeNodeDto,
  DocumentOrganizationTreeResponse,
  DocumentUsersListResponse,
  DocumentsFlowContextResponse,
  IncomingDocumentDetailResponse,
  IncomingDocumentsFilters,
  IncomingDocumentsListResponse,
  OutgoingDocumentDetailResponse,
  OutgoingDocumentsFilters,
  OutgoingDocumentsListResponse,
  DocumentTypesResponse,
  UpdateIncomingRecipientStatusRequest,
  UpdateOutgoingDocumentRequest,
  UpdateOutgoingRecipientsRequest,
} from '@/types/features/documentsFlow';
import type { AppDispatch, RootState } from '../store';
import {
  createDocumentError,
  createDocumentStart,
  createDocumentSuccess,
  documentTypesFetch,
  documentTypesFetched,
  documentTypesFetchError,
  incomingListFetch,
  incomingListFetched,
  incomingListFetchError,
  newIncomingCountFetched,
  incomingDetailFetch,
  incomingDetailFetchError,
  outgoingListFetch,
  outgoingListFetched,
  outgoingListFetchError,
  outgoingDetailFetch,
  outgoingDetailFetchError,
  outgoingQuickPreviewFetch,
  outgoingQuickPreviewFetched,
  outgoingQuickPreviewFetchError,
  pickerDataFetch,
  pickerDataFetched,
  pickerDataFetchError,
  senderOrganizationsFetch,
  senderOrganizationsFetched,
  senderOrganizationsFetchError,
  removeIncomingExecutorRow,
  removeOutgoingListDocument,
} from './documentsFlowSlice';
import {
  prepareOutgoingDetailResponse,
  type OutgoingDocumentDetailRaw,
} from './normalizeOutgoingDetail';
import {
  syncIncomingFromDetailResponse,
  syncOutgoingFromDetailResponse,
  syncOutgoingFromDocument,
} from './syncDocumentState';
import type {
  OrganizationListItem,
  OrganizationsListResponse,
} from '@/types/features/organizations';

const SENDER_ORGANIZATIONS_PAGE_SIZE = 100;

function authHeaders(accessToken: string | null): HeadersInit {
  return { Authorization: `Bearer ${accessToken}` };
}

async function fetchDocumentsFlowContextRaw(
  getState: () => RootState,
): Promise<DocumentsFlowContextResponse> {
  const accessToken = getState().auth.accessToken;
  const raw = await apiFetch<DocumentsFlowContextResponse>(documentsFlowUrl('/context'), {
    method: 'GET',
    credentials: 'include',
    headers: authHeaders(accessToken),
  });

  return {
    isAdmin: raw.isAdmin,
    organization: raw.organization ?? null,
  };
}

async function fetchOrganizationTreeFromDocumentsFlow(
  getState: () => RootState,
): Promise<DocumentOrganizationTreeNodeDto[]> {
  const accessToken = getState().auth.accessToken;
  const data = await apiFetch<DocumentOrganizationTreeResponse>(
    documentsFlowUrl('/organizations/tree'),
    {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders(accessToken),
    },
  );

  return data.organizations ?? [];
}

export const fetchDocumentTypes = () =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(documentTypesFetch());
      const accessToken = getState().auth.accessToken;
      const data = await apiFetch<DocumentTypesResponse>(documentsFlowUrl('/types'), {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(accessToken),
      });
      dispatch(documentTypesFetched(data.types));
      return data.types;
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(documentTypesFetchError(message));
      throw e;
    }
  };

/** Подсказка названия нового документа по типу — `GET /spa/api/documents-flow/types/{id}/default-name`. */
export const fetchDocumentTypeDefaultName = (typeId: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState) => {
    const accessToken = getState().auth.accessToken;
    return apiFetch<{ name: string; nextNumber: number }>(
      documentsFlowUrl(`/types/${typeId}/default-name`),
      {
        method: 'GET',
        cache: 'no-store',
        credentials: 'include',
        headers: accessToken ? authHeaders(accessToken) : undefined,
        isCustomErrorHandler: true,
      },
    );
  };

/** Список организаций для выбора отправителя (админ) с кэшированием в `documentsFlow.senderOrganizations`. */
export const fetchDocumentsFlowOrganizations = (force = false) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<OrganizationListItem[]> => {
    const current = getState().documentsFlow.senderOrganizations;
    if (!force && (current.loaded || current.loading)) {
      return current.items;
    }
    dispatch(senderOrganizationsFetch());
    try {
      const accessToken = getState().auth.accessToken;
      const data = await apiFetch<OrganizationsListResponse>(
        `/spa/api/organizations?page=1&page_size=${SENDER_ORGANIZATIONS_PAGE_SIZE}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(accessToken),
        },
      );
      dispatch(senderOrganizationsFetched(data.organizations));
      return data.organizations;
    } catch (e: unknown) {
      dispatch(senderOrganizationsFetchError());
      throw e;
    }
  };

let newIncomingCountTicket = 0;
let incomingListTicket = 0;

export const fetchNewIncomingCount = () =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const { accessToken, user } = getState().auth;
    if (!accessToken || !user) return;
    const ticket = ++newIncomingCountTicket;
    try {
      const { total } = await apiFetch<{ total: number }>(documentsFlowUrl('/incoming/count'), {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(accessToken),
        isCustomErrorHandler: true,
      });
      if (ticket !== newIncomingCountTicket || getState().auth.user?.id !== user.id) return;
      if (Number.isSafeInteger(total) && total >= 0) dispatch(newIncomingCountFetched(total));
    } catch {
      return;
    }
  };

export interface FetchIncomingDocumentsParams {
  page?: number;
  pageSize?: number;
  filters?: Partial<IncomingDocumentsFilters>;
  /** Не прятать список за спиннер: фоновое обновление после уведомления. */
  silent?: boolean;
}

export const fetchIncomingDocuments = (params: FetchIncomingDocumentsParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const ticket = ++incomingListTicket;
    const userId = getState().auth.user?.id;
    const state = getState().documentsFlow.inDocuments;
    const silent = params.silent === true;
    const isCurrent = () => ticket === incomingListTicket && userId === getState().auth.user?.id
      && (!state.active || getState().documentsFlow.inDocuments.active);
    try {
      if (!silent) dispatch(incomingListFetch());
      const page = params.page ?? state.page ?? DEFAULT_PAGE;
      const pageSize = params.pageSize ?? state.pageSize ?? DEFAULT_PAGE_SIZE;
      const filters = { ...state.filters, ...params.filters };
      const accessToken = getState().auth.accessToken;

      const query = new URLSearchParams({
        page: String(page),
        page_size: String(pageSize),
      });
      if (filters.status) query.set('status', filters.status);
      if (filters.typeId) query.set('type_id', filters.typeId);
      const creator = effectiveTextFilter(filters.creator);
      const name = effectiveTextFilter(filters.name);
      if (creator) query.set('creator', creator);
      if (name) query.set('name', name);
      if (filters.createdFrom) query.set('created_from', filters.createdFrom);
      if (filters.createdTo) query.set('created_to', filters.createdTo);

      const data = await apiFetch<IncomingDocumentsListResponse>(
        documentsFlowUrl('/incoming', query),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(accessToken),
          isCustomErrorHandler: silent,
        },
      );

      if (!isCurrent()) return;
      dispatch(incomingListFetched({ response: data, page, pageSize, filters }));
      return data;
    } catch (e: unknown) {
      if (!isCurrent() || (silent && !state.loading)) return;
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(incomingListFetchError(message));
      if (!silent) throw e;
    }
  };

export interface FetchOutgoingDocumentsParams {
  page?: number;
  pageSize?: number;
  filters?: Partial<OutgoingDocumentsFilters>;
}

export const fetchOutgoingDocuments = (params: FetchOutgoingDocumentsParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(outgoingListFetch());
      const state = getState().documentsFlow.outDocuments;
      const page = params.page ?? state.page ?? DEFAULT_PAGE;
      const pageSize = params.pageSize ?? state.pageSize ?? DEFAULT_PAGE_SIZE;
      const filters = { ...state.filters, ...params.filters };
      const accessToken = getState().auth.accessToken;

      const query = new URLSearchParams({
        page: String(page),
        page_size: String(pageSize),
      });
      if (filters.typeId) query.set('type_id', filters.typeId);
      const name = effectiveTextFilter(filters.name);
      if (name) query.set('name', name);

      const data = await apiFetch<OutgoingDocumentsListResponse>(
        documentsFlowUrl('/outgoing', query),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(accessToken),
        },
      );

      dispatch(outgoingListFetched({ response: data, page, pageSize, filters }));
      return data;
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(outgoingListFetchError(message));
      throw e;
    }
  };

export type CreateDocumentMode = 'draft' | 'send';

export const submitCreateDocument = (
  payload: Omit<CreateDocumentRequest, 'status' | 'isPublished'>,
  mode: CreateDocumentMode,
) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(createDocumentStart());
      const accessToken = getState().auth.accessToken;
      const body: CreateDocumentRequest = {
        ...payload,
        status: mode === 'draft' ? 'DRAFT' : 'NEW',
        isPublished: mode === 'send',
      };

      const data = await apiFetch<CreateDocumentResponse>(documentsFlowUrl('/documents'), {
        method: 'POST',
        credentials: 'include',
        headers: {
          ...authHeaders(accessToken),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      dispatch(createDocumentSuccess());
      return data.document;
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(createDocumentError(message));
      throw e;
    }
  };

export const loadDocumentsFlowPickerData = (force = false) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const picker = getState().documentsFlow.picker;
    const needsReload = force || (picker.loaded && picker.orgTreeNodes.length === 0);

    if (!needsReload && picker.loaded && !picker.loading) {
      return {
        context: picker.context,
        orgTreeNodes: picker.orgTreeNodes,
      };
    }

    if (picker.loading) {
      return {
        context: picker.context,
        orgTreeNodes: picker.orgTreeNodes,
      };
    }

    dispatch(pickerDataFetch());

    try {
      const [context, orgTreeNodes] = await Promise.all([
        fetchDocumentsFlowContextRaw(getState),
        fetchOrganizationTreeFromDocumentsFlow(getState),
      ]);

      dispatch(pickerDataFetched({ context, orgTreeNodes }));

      return { context, orgTreeNodes };
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Не удалось загрузить данные организаций';
      dispatch(pickerDataFetchError(message));
      throw e;
    }
  };

export const fetchOrganizationUsersForDocument = (organizationId: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState) => {
    const accessToken = getState().auth.accessToken;
    const data = await apiFetch<DocumentUsersListResponse>(
      documentsFlowUrl(`/organizations/${organizationId}/users`),
      {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(accessToken),
      },
    );

    return { users: data.users ?? [] };
  };

export const searchDocumentUsers = (query: string) =>
  async (_dispatch: AppDispatch, getState: () => RootState) => {
    const accessToken = getState().auth.accessToken;
    const q = new URLSearchParams({ query });
    const data = await apiFetch<DocumentUsersListResponse>(documentsFlowUrl('/users/search', q), {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders(accessToken),
    });

    return { users: data.users ?? [] };
  };

export const fetchOutgoingDocument = (id: number, signal?: AbortSignal) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(outgoingDetailFetch());
      const accessToken = getState().auth.accessToken;
      const data = await apiFetch<OutgoingDocumentDetailRaw>(
        documentsFlowUrl(`/outgoing/${id}`),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(accessToken),
          signal,
        },
      );
      if (getState().documentsFlow.outDocuments.selectedDocumentId !== id) return;
      syncOutgoingFromDetailResponse(
        dispatch,
        data,
        getState().documentsFlow.outgoingDetail.data,
      );
      return data;
    } catch (e: unknown) {
      // Запрос отменён (переключились на другой документ) — устаревший ответ игнорируем.
      if (e instanceof DOMException && e.name === 'AbortError') return;
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(outgoingDetailFetchError(message));
      throw e;
    }
  };

/** Read-only снимок исходящего без перезаписи однослотового `outgoingDetail` правой панели. */
export const fetchOutgoingDocumentSnapshot = (
  id: number,
  options: { signal?: AbortSignal; silent?: boolean } = {},
) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<OutgoingDocumentDetailResponse> => {
    const raw = await apiFetch<OutgoingDocumentDetailRaw>(documentsFlowUrl(`/outgoing/${id}`), {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken),
      signal: options.signal,
      isCustomErrorHandler: options.silent === true,
    });
    return prepareOutgoingDetailResponse(raw, null);
  };

/** Быстрый просмотр исходящего в модалке: отдельный слот `outgoingQuickPreview`, без влияния на правую панель. */
export const fetchOutgoingQuickPreview = (id: number, signal?: AbortSignal) =>
  async (dispatch: AppDispatch) => {
    dispatch(outgoingQuickPreviewFetch());
    try {
      const normalized = await dispatch(
        fetchOutgoingDocumentSnapshot(id, { signal, silent: true }),
      );
      if (signal?.aborted) return null;
      dispatch(outgoingQuickPreviewFetched(normalized));
      return normalized;
    } catch (e: unknown) {
      if (signal?.aborted || (e instanceof DOMException && e.name === 'AbortError')) return null;
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(outgoingQuickPreviewFetchError(message));
      return null;
    }
  };

export const fetchIncomingDocument = (id: number, signal?: AbortSignal) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(incomingDetailFetch());
      const accessToken = getState().auth.accessToken;
      const data = await apiFetch<IncomingDocumentDetailResponse>(
        documentsFlowUrl(`/incoming/${id}`),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(accessToken),
          signal,
        },
      );
      const knownStatus = getState().documentsFlow.inDocuments.items.find(
        (row) => row.document?.id === id,
      )?.recipientStatus;
      const stillSelected = getState().documentsFlow.inDocuments.selectedDocumentId === id;
      if (stillSelected) {
        syncIncomingFromDetailResponse(dispatch, data);
      }
      // Открытие переводит «Новый» в «Просмотрен» на сервере. Строки могло не быть на странице.
      if (knownStatus === 'NEW' || (knownStatus == null && data.userRecipient?.status === 'VIEWED')) {
        void dispatch(fetchNewIncomingCount());
      }
      if (!stillSelected) return;
      return data;
    } catch (e: unknown) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(incomingDetailFetchError(message));
      throw e;
    }
  };

export const updateOutgoingDocument = (id: number, payload: UpdateOutgoingDocumentRequest) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const accessToken = getState().auth.accessToken;
    const { document } = await apiFetch<{ document: OutgoingDocumentDetailResponse['document'] }>(
      documentsFlowUrl(`/outgoing/${id}`),
      {
        method: 'PATCH',
        credentials: 'include',
        headers: { ...authHeaders(accessToken), 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
    );
    syncOutgoingFromDocument(
      dispatch,
      document,
      getState().documentsFlow.outgoingDetail.data,
    );
    return document;
  };

export const deleteOutgoingDocument = (id: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const accessToken = getState().auth.accessToken;
    await apiFetch<void>(documentsFlowUrl(`/outgoing/${id}`), {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(accessToken),
    });
    dispatch(removeOutgoingListDocument(id));
  };

export const leaveDocumentExecutor = (id: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const accessToken = getState().auth.accessToken;
    await apiFetch<void>(documentsFlowUrl(`/documents/${id}/executor`), {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(accessToken),
    });
    dispatch(removeIncomingExecutorRow(id));
    void dispatch(fetchNewIncomingCount());
  };

export const publishOutgoingDocument = (id: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const accessToken = getState().auth.accessToken;
    const { document } = await apiFetch<{ document: OutgoingDocumentDetailResponse['document'] }>(
      documentsFlowUrl(`/outgoing/${id}/publish`),
      {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(accessToken),
      },
    );
    syncOutgoingFromDocument(
      dispatch,
      document,
      getState().documentsFlow.outgoingDetail.data,
    );
    return document;
  };

/** Черновик из редактора: статус «Новый» и публикация одним сохранением. POST /publish черновик отклоняет. */
export const publishDraftOutgoingDocument = (id: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const accessToken = getState().auth.accessToken;
    const data = await apiFetch<OutgoingDocumentDetailRaw>(documentsFlowUrl(`/outgoing/${id}`), {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders(accessToken),
    });
    const doc = data.document;
    return dispatch(
      updateOutgoingDocument(id, {
        name: doc.name,
        organizationId: doc.organization?.id ?? 0,
        status: 'NEW',
        isPublished: true,
      }),
    );
  };

export const updateOutgoingRecipients = (id: number, payload: UpdateOutgoingRecipientsRequest) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const accessToken = getState().auth.accessToken;
    const data = await apiFetch<OutgoingDocumentDetailRaw>(
      documentsFlowUrl(`/outgoing/${id}/recipients`),
      {
        method: 'PUT',
        credentials: 'include',
        headers: { ...authHeaders(accessToken), 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
    );
    syncOutgoingFromDetailResponse(
      dispatch,
      data,
      getState().documentsFlow.outgoingDetail.data,
    );
    return data;
  };

export const updateIncomingRecipientStatus = (
  id: number,
  payload: UpdateIncomingRecipientStatusRequest,
) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const prevState = getState().documentsFlow;
    const prevStatus =
      prevState.inDocuments.items.find((item) => item.document?.id === id)?.recipientStatus ?? null;
    const accessToken = getState().auth.accessToken;
    const data = await apiFetch<IncomingDocumentDetailResponse>(
      documentsFlowUrl(`/incoming/${id}/recipient-status`),
      {
        method: 'PATCH',
        credentials: 'include',
        headers: { ...authHeaders(accessToken), 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
    );
    const isSelected = getState().documentsFlow.inDocuments.selectedDocumentId === id;
    syncIncomingFromDetailResponse(dispatch, data, { syncDetail: isSelected });
    if (prevStatus === 'NEW' && data.userRecipient?.status !== 'NEW') {
      void dispatch(fetchNewIncomingCount());
    }
    return data;
  };
