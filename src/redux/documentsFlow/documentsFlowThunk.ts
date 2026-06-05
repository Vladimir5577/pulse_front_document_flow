import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from '@/config';
import { apiFetch } from '@/lib/api';
import {
  documentsFlowUrl,
  normalizeDocumentOrganizationTree,
  normalizeDocumentUsers,
} from '@/features/DocumentsFlow/documentsFlowApi';
import type {
  CreateDocumentRequest,
  CreateDocumentResponse,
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
  incomingDetailFetch,
  incomingDetailFetched,
  incomingDetailFetchError,
  outgoingListFetch,
  outgoingListFetched,
  outgoingListFetchError,
  outgoingDetailFetch,
  outgoingDetailFetched,
  outgoingDetailFetchError,
} from './documentsFlowSlice';

function authHeaders(accessToken: string | null): HeadersInit {
  return { Authorization: `Bearer ${accessToken}` };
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

export interface FetchIncomingDocumentsParams {
  page?: number;
  pageSize?: number;
  filters?: Partial<IncomingDocumentsFilters>;
}

export const fetchIncomingDocuments = (params: FetchIncomingDocumentsParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(incomingListFetch());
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
      if (filters.creator.trim()) query.set('creator', filters.creator.trim());
      if (filters.name.trim()) query.set('name', filters.name.trim());
      if (filters.createdFrom) query.set('created_from', filters.createdFrom);
      if (filters.createdTo) query.set('created_to', filters.createdTo);

      const data = await apiFetch<IncomingDocumentsListResponse>(
        documentsFlowUrl('/incoming', query),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(accessToken),
        },
      );

      dispatch(incomingListFetched({ response: data, page, pageSize, filters }));
      return data;
    } catch (e: unknown) {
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
      if (filters.name.trim()) query.set('name', filters.name.trim());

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

export const fetchDocumentsFlowContext = () =>
  async (_dispatch: AppDispatch, getState: () => RootState) => {
    const accessToken = getState().auth.accessToken;
    const isAdminFromRoles = getState().auth.user?.roles.includes('ROLE_ADMIN') ?? false;
    const raw = await apiFetch<
      DocumentsFlowContextResponse & { is_admin?: boolean }
    >(documentsFlowUrl('/context'), {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders(accessToken),
    });

    return {
      isAdmin: raw.isAdmin ?? raw.is_admin ?? isAdminFromRoles,
      organization: raw.organization ?? null,
    } satisfies DocumentsFlowContextResponse;
  };

export const fetchDocumentsFlowOrganizationTree = () =>
  async (_dispatch: AppDispatch, getState: () => RootState) => {
    const accessToken = getState().auth.accessToken;
    const data = await apiFetch<DocumentOrganizationTreeResponse>(
      documentsFlowUrl('/organizations/tree'),
      {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(accessToken),
      },
    );

    return { organizations: normalizeDocumentOrganizationTree(data) };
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

    return { users: normalizeDocumentUsers(data.users) };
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

    return { users: normalizeDocumentUsers(data.users) };
  };

export const fetchOutgoingDocument = (id: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(outgoingDetailFetch());
      const accessToken = getState().auth.accessToken;
      const data = await apiFetch<OutgoingDocumentDetailResponse>(
        documentsFlowUrl(`/outgoing/${id}`),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(accessToken),
        },
      );
      dispatch(outgoingDetailFetched(data));
      return data;
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(outgoingDetailFetchError(message));
      throw e;
    }
  };

export const fetchIncomingDocument = (id: number) =>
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
        },
      );
      dispatch(incomingDetailFetched(data));
      return data;
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(incomingDetailFetchError(message));
      throw e;
    }
  };

export const updateOutgoingDocument = (id: number, payload: UpdateOutgoingDocumentRequest) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const accessToken = getState().auth.accessToken;
    await apiFetch<{ document: OutgoingDocumentDetailResponse['document'] }>(
      documentsFlowUrl(`/outgoing/${id}`),
      {
        method: 'PATCH',
        credentials: 'include',
        headers: { ...authHeaders(accessToken), 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
    );
    return dispatch(fetchOutgoingDocument(id));
  };

export const publishOutgoingDocument = (id: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const accessToken = getState().auth.accessToken;
    await apiFetch<{ document: OutgoingDocumentDetailResponse['document'] }>(
      documentsFlowUrl(`/outgoing/${id}/publish`),
      {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(accessToken),
      },
    );
    return dispatch(fetchOutgoingDocument(id));
  };

export const updateOutgoingRecipients = (id: number, payload: UpdateOutgoingRecipientsRequest) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const accessToken = getState().auth.accessToken;
    await apiFetch<OutgoingDocumentDetailResponse>(
      documentsFlowUrl(`/outgoing/${id}/recipients`),
      {
        method: 'PUT',
        credentials: 'include',
        headers: { ...authHeaders(accessToken), 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
    );
    return dispatch(fetchOutgoingDocument(id));
  };

export const updateIncomingRecipientStatus = (
  id: number,
  payload: UpdateIncomingRecipientStatusRequest,
) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const accessToken = getState().auth.accessToken;
    await apiFetch<IncomingDocumentDetailResponse>(
      documentsFlowUrl(`/incoming/${id}/recipient-status`),
      {
        method: 'PATCH',
        credentials: 'include',
        headers: { ...authHeaders(accessToken), 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
    );
    return dispatch(fetchIncomingDocument(id));
  };
