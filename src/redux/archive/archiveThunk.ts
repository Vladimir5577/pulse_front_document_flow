import { apiFetch } from '@/lib/api';
import type {
  ArchiveDocument,
  ArchiveDocumentPatch,
  ArchiveDocumentType,
  ArchiveGroup,
  ArchiveMember,
  ArchiveRole,
  ArchiveTag,
  ArchiveUpload,
  ArchiveUploadPayload,
} from '@/types/features/archive';

import type { AppDispatch, RootState } from '../store';
import {
  archiveDocumentRemoved,
  archiveDocumentReplaced,
  archiveDocumentsFetch,
  archiveDocumentsFetched,
  archiveDocumentsFetchError,
  archiveDocumentTypesFetched,
  archiveGroupsFetched,
  archiveGroupUpserted,
  archiveMemberRemoved,
  archiveMembersFetch,
  archiveMembersFetched,
  archiveMembersFetchError,
  archiveMemberUpserted,
  archiveTagAdded,
  archiveTagsFetched,
  archiveUploadAdded,
  archiveUploadsFetched,
} from './archiveSlice';

const BASE = '/spa/api/archive';
const ADMIN = `${BASE}/admin`;

const authHeaders = (accessToken: string | null): HeadersInit => ({
  Authorization: `Bearer ${accessToken}`,
});

const jsonHeaders = (accessToken: string | null): HeadersInit => ({
  ...authHeaders(accessToken),
  'Content-Type': 'application/json',
});

/** Файл документа: без original — PDF для просмотра, с original — исходник. */
export const archiveFilePath = (groupId: number, documentId: number, original = false): string =>
  `${BASE}/groups/${groupId}/documents/${documentId}/file${original ? '?original=1' : ''}`;

const requireGroup = (getState: () => RootState): number => {
  const groupId = getState().archive.groupId;
  if (groupId === null) throw new Error('Группа архива не выбрана');
  return groupId;
};

export const fetchArchiveGroups = () =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const data = await apiFetch<{ items: ArchiveGroup[]; isAdmin: boolean }>(`${BASE}/groups`, {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken),
    });
    dispatch(archiveGroupsFetched(data));
  };

export const fetchArchiveDocuments = () =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const groupId = requireGroup(getState);
    const { filters } = getState().archive;
    const query = new URLSearchParams({ page: String(filters.page), sort: filters.sort });
    if (filters.q.trim()) query.set('q', filters.q.trim());
    if (filters.documentTypeId !== null) query.set('documentTypeId', String(filters.documentTypeId));
    if (filters.tagIds.length > 0) query.set('tagIds', filters.tagIds.join(','));
    if (filters.createdFrom) query.set('createdFrom', filters.createdFrom);
    if (filters.createdTo) query.set('createdTo', filters.createdTo);

    dispatch(archiveDocumentsFetch());
    try {
      const data = await apiFetch<{ items: ArchiveDocument[]; total: number; pageSize: number }>(
        `${BASE}/groups/${groupId}/documents?${query}`,
        { method: 'GET', credentials: 'include', headers: authHeaders(getState().auth.accessToken) },
      );
      // Пока шёл запрос, пользователь мог переключить группу — чужой ответ не кладём.
      if (getState().archive.groupId === groupId) {
        dispatch(archiveDocumentsFetched(data));
      }
    } catch (error) {
      dispatch(archiveDocumentsFetchError());
      throw error;
    }
  };

export const fetchArchiveTags = () =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const groupId = requireGroup(getState);
    const data = await apiFetch<{ items: ArchiveTag[] }>(`${BASE}/groups/${groupId}/tags`, {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken),
    });
    if (getState().archive.groupId === groupId) {
      dispatch(archiveTagsFetched(data.items));
    }
  };

export const createArchiveTag = (name: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<ArchiveTag> => {
    const groupId = requireGroup(getState);
    const tag = await apiFetch<ArchiveTag>(`${BASE}/groups/${groupId}/tags`, {
      method: 'POST',
      credentials: 'include',
      headers: jsonHeaders(getState().auth.accessToken),
      body: JSON.stringify({ name }),
    });
    dispatch(archiveTagAdded(tag));
    return tag;
  };

export const fetchArchiveDocumentTypes = () =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const data = await apiFetch<{ items: ArchiveDocumentType[] }>(`${BASE}/document-types`, {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken),
    });
    dispatch(archiveDocumentTypesFetched(data.items));
  };

export const updateArchiveDocument = (documentId: number, patch: ArchiveDocumentPatch) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<ArchiveDocument> => {
    const groupId = requireGroup(getState);
    const doc = await apiFetch<ArchiveDocument>(`${BASE}/groups/${groupId}/documents/${documentId}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: jsonHeaders(getState().auth.accessToken),
      body: JSON.stringify(patch),
    });
    dispatch(archiveDocumentReplaced(doc));
    return doc;
  };

export const deleteArchiveDocument = (documentId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const groupId = requireGroup(getState);
    await apiFetch(`${BASE}/groups/${groupId}/documents/${documentId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken),
    });
    dispatch(archiveDocumentRemoved(documentId));
  };

export const uploadArchiveDocument = (payload: ArchiveUploadPayload) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const groupId = requireGroup(getState);
    const body = new FormData();
    body.append('file', payload.file);
    if (payload.title.trim()) body.append('title', payload.title.trim());
    if (payload.documentTypeId !== null) body.append('documentTypeId', String(payload.documentTypeId));
    if (payload.tagIds.length > 0) body.append('tagIds', payload.tagIds.join(','));
    if (payload.created) body.append('created', payload.created);

    const upload = await apiFetch<ArchiveUpload>(`${BASE}/groups/${groupId}/documents`, {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken),
      body,
    });
    dispatch(archiveUploadAdded(upload));
  };

/** Опрос загрузок в обработке. Возвращает, сколько готово за этот опрос. */
export const pollArchiveUploads = () =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<number> => {
    const groupId = requireGroup(getState);
    const data = await apiFetch<{ items: ArchiveUpload[]; finished: number }>(
      `${BASE}/groups/${groupId}/uploads`,
      {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(getState().auth.accessToken),
        isCustomErrorHandler: true,
      },
    );
    if (getState().archive.groupId !== groupId) return 0;
    dispatch(archiveUploadsFetched(data.items));
    return data.finished;
  };

// --- Администрирование ---

export const createArchiveGroup = (name: string) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const group = await apiFetch<ArchiveGroup>(`${ADMIN}/groups`, {
      method: 'POST',
      credentials: 'include',
      headers: jsonHeaders(getState().auth.accessToken),
      body: JSON.stringify({ name }),
    });
    dispatch(archiveGroupUpserted(group));
  };

export const renameArchiveGroup = (groupId: number, name: string) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const group = await apiFetch<ArchiveGroup>(`${ADMIN}/groups/${groupId}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: jsonHeaders(getState().auth.accessToken),
      body: JSON.stringify({ name }),
    });
    dispatch(archiveGroupUpserted(group));
  };

export const fetchArchiveMembers = () =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const groupId = requireGroup(getState);
    dispatch(archiveMembersFetch());
    try {
      const data = await apiFetch<{ items: ArchiveMember[] }>(`${ADMIN}/groups/${groupId}/members`, {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(getState().auth.accessToken),
      });
      if (getState().archive.groupId === groupId) {
        dispatch(archiveMembersFetched(data.items));
      }
    } catch (error) {
      dispatch(archiveMembersFetchError());
      throw error;
    }
  };

export const addArchiveMember = (userId: number, role: ArchiveRole) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const groupId = requireGroup(getState);
    const member = await apiFetch<ArchiveMember>(`${ADMIN}/groups/${groupId}/members`, {
      method: 'POST',
      credentials: 'include',
      headers: jsonHeaders(getState().auth.accessToken),
      body: JSON.stringify({ userId, role }),
    });
    dispatch(archiveMemberUpserted(member));
  };

export const updateArchiveMember = (memberId: number, role: ArchiveRole) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const member = await apiFetch<ArchiveMember>(`${ADMIN}/members/${memberId}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: jsonHeaders(getState().auth.accessToken),
      body: JSON.stringify({ role }),
    });
    dispatch(archiveMemberUpserted(member));
  };

export const removeArchiveMember = (memberId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    await apiFetch(`${ADMIN}/members/${memberId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken),
    });
    dispatch(archiveMemberRemoved(memberId));
  };

export const createArchiveDocumentType = (name: string) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    await apiFetch<ArchiveDocumentType>(`${ADMIN}/document-types`, {
      method: 'POST',
      credentials: 'include',
      headers: jsonHeaders(getState().auth.accessToken),
      body: JSON.stringify({ name }),
    });
    await dispatch(fetchArchiveDocumentTypes());
  };

export const deleteArchiveDocumentType = (typeId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    await apiFetch(`${ADMIN}/document-types/${typeId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken),
    });
    await dispatch(fetchArchiveDocumentTypes());
  };
