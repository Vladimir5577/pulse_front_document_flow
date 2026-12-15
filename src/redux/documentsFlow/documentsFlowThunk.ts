import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from '@/config';
import { effectiveTextFilter } from '@/features/DocumentsFlow/documentsFlowFilters';
import { apiFetch } from '@/lib/api';
import {
  documentsFlowUrl,
  mapOrganizationDetailToTreeNode,
  mapWithConcurrency,
  normalizeDocumentOrganizationTree,
  normalizeDocumentUsers,
  organizationTreeHasNestedChildren,
} from '@/features/DocumentsFlow/documentsFlowApi';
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
import type { OrganizationViewResponse, OrganizationsListResponse } from '@/types/features/organizations';
import type { UsersListResponse } from '@/types/features/users';

const ORGANIZATIONS_FALLBACK_PAGE_SIZE = 100;
const ORGANIZATION_DETAILS_CONCURRENCY = 8;

function authHeaders(accessToken: string | null): HeadersInit {
  return { Authorization: `Bearer ${accessToken}` };
}

async function fetchDocumentsFlowContextRaw(
  getState: () => RootState,
): Promise<DocumentsFlowContextResponse> {
  const accessToken = getState().auth.accessToken;
  const isAdminFromRoles = getState().auth.user?.roles.includes('ROLE_ADMIN') ?? false;
  const raw = await apiFetch<
    DocumentsFlowContextResponse & { is_admin?: boolean; organization?: DocumentsFlowContextResponse['organization'] }
  >(documentsFlowUrl('/context'), {
    method: 'GET',
    credentials: 'include',
    headers: authHeaders(accessToken),
  });

  return {
    isAdmin: raw.isAdmin ?? raw.is_admin ?? isAdminFromRoles,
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
      isCustomErrorHandler: true,
    },
  );

  return normalizeDocumentOrganizationTree(data);
}

async function fetchOrganizationTreeFallback(
  getState: () => RootState,
): Promise<DocumentOrganizationTreeNodeDto[]> {
  const accessToken = getState().auth.accessToken;
  const headers = authHeaders(accessToken);

  const listResponse = await apiFetch<OrganizationsListResponse>(
    `/spa/api/organizations?page=1&page_size=${ORGANIZATIONS_FALLBACK_PAGE_SIZE}`,
    {
      method: 'GET',
      credentials: 'include',
      headers,
    },
  );

  if (listResponse.organizations.length === 0) {
    return [];
  }

  const treeNodes = await mapWithConcurrency(
    listResponse.organizations,
    ORGANIZATION_DETAILS_CONCURRENCY,
    async (org) => {
      try {
        const detail = await apiFetch<OrganizationViewResponse>(`/spa/api/organizations/${org.id}`, {
          method: 'GET',
          credentials: 'include',
          headers,
        });

        return mapOrganizationDetailToTreeNode(detail.organization);
      } catch {
        return {
          id: org.id,
          name: org.name,
          type: 'organization' as const,
          children: [],
        };
      }
    },
  );

  return treeNodes.sort((left, right) => left.name.localeCompare(right.name, 'ru'));
}

async function resolveDocumentsFlowOrganizationTree(
  getState: () => RootState,
): Promise<DocumentOrganizationTreeNodeDto[]> {
  try {
    const tree = await fetchOrganizationTreeFromDocumentsFlow(getState);
    if (tree.length > 0 && organizationTreeHasNestedChildren(tree)) {
      return tree;
    }
  } catch {
    // fallback ниже
  }

  return fetchOrganizationTreeFallback(getState);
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

let newIncomingCountTicket = 0;

/** Сколько входящих ещё в статусе «Новый». Тот же список, страница из одной строки. */
export const fetchNewIncomingCount = () =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const ticket = ++newIncomingCountTicket;
    try {
      const query = new URLSearchParams({
        page: '1',
        page_size: '1',
        status: 'NEW',
      });
      const data = await apiFetch<IncomingDocumentsListResponse>(
        documentsFlowUrl('/incoming', query),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(getState().auth.accessToken),
          isCustomErrorHandler: true,
        },
      );
      if (ticket !== newIncomingCountTicket) return;
      dispatch(newIncomingCountFetched(data.pagination.total_items));
    } catch {
      // бейдж фоновый: тост на каждом тике только шумит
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
    const silent = params.silent === true;
    try {
      if (!silent) dispatch(incomingListFetch());
      const state = getState().documentsFlow.inDocuments;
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

      dispatch(incomingListFetched({ response: data, page, pageSize, filters }));
      return data;
    } catch (e: unknown) {
      if (silent) return;
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(incomingListFetchError(message));
      throw e;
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
    const hasFlatCachedTree =
      picker.loaded &&
      picker.orgTreeNodes.length > 0 &&
      !organizationTreeHasNestedChildren(picker.orgTreeNodes);
    const needsReload =
      force || (picker.loaded && picker.orgTreeNodes.length === 0) || hasFlatCachedTree;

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
      const context = await fetchDocumentsFlowContextRaw(getState);
      const orgTreeNodes = await resolveDocumentsFlowOrganizationTree(getState);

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
    const headers = authHeaders(accessToken);

    try {
      const data = await apiFetch<DocumentUsersListResponse>(
        documentsFlowUrl(`/organizations/${organizationId}/users`),
        {
          method: 'GET',
          credentials: 'include',
          headers,
        },
      );

      const users = normalizeDocumentUsers(data.users);
      if (users.length > 0) {
        return { users };
      }
    } catch {
      // fallback ниже
    }

    const detail = await apiFetch<OrganizationViewResponse>(`/spa/api/organizations/${organizationId}`, {
      method: 'GET',
      credentials: 'include',
      headers,
    });

    return { users: normalizeDocumentUsers(detail.users) };
  };

export const searchDocumentUsers = (query: string) =>
  async (_dispatch: AppDispatch, getState: () => RootState) => {
    const accessToken = getState().auth.accessToken;
    const headers = authHeaders(accessToken);
    const q = new URLSearchParams({ query });

    try {
      const data = await apiFetch<DocumentUsersListResponse>(documentsFlowUrl('/users/search', q), {
        method: 'GET',
        credentials: 'include',
        headers,
      });

      const users = normalizeDocumentUsers(data.users);
      if (users.length > 0) {
        return { users };
      }
    } catch {
      // fallback ниже
    }

    const fallbackQuery = new URLSearchParams({
      page: '1',
      page_size: '50',
      search: query.trim(),
    });

    const usersResponse = await apiFetch<UsersListResponse>(
      `/spa/api/users?${fallbackQuery.toString()}`,
      {
        method: 'GET',
        credentials: 'include',
        headers,
      },
    );

    return { users: normalizeDocumentUsers(usersResponse.users) };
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
