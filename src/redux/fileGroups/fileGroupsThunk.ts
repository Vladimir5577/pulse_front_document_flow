import { apiFetch } from '@/lib/api';
import type {
  FileGroupCreatableFormat,
  FileGroupCreateFileOptions,
  FileGroupCreateFileResponse,
  FileGroupDetail,
  FileGroupEditorOpen,
  FileGroupExcalidrawFile,
  FileGroupExcalidrawScene,
  FileGroupFolderItem,
  FileGroupRenameFileResponse,
  FileGroupSummary,
  FileGroupTransferPayload,
  FileGroupTransferResponse,
  FileGroupUploadFileResponse,
  FileGroupUser,
} from '@/types/features/fileGroups';

import type { AppDispatch, RootState } from '../store';
import {
  fileGroupCreated,
  fileGroupDetailInvalidated,
  fileGroupDetailUpdated,
  fileGroupFoldersFetch,
  fileGroupFoldersFetchError,
  fileGroupFoldersFetched,
  fileGroupRemoved,
  fileGroupRenamed,
  fileGroupsFetch,
  fileGroupsFetchError,
  fileGroupsFetched,
} from './fileGroupsSlice';

const API = '/spa/api/file-groups';

function authHeaders(accessToken: string | null, json = false): HeadersInit {
  return {
    Authorization: `Bearer ${accessToken ?? ''}`,
    ...(json ? { 'Content-Type': 'application/json' } : {}),
  };
}

function groupUrl(groupId: number, path = '', query?: URLSearchParams): string {
  const base = `${API}/${groupId}${path}`;
  const search = query?.toString();
  return search ? `${base}?${search}` : base;
}

function isSameSession(getState: () => RootState, startedUserId: number | null): boolean {
  return (getState().auth.user?.id ?? null) === startedUserId;
}

/** Дедупликация параллельных `GET /{id}/folders` в рамках одной активной сессии. */
const inFlightFolders = new Map<string, Promise<FileGroupFolderItem[]>>();

export const fetchFileGroupsList = (options?: { silent?: boolean }) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<FileGroupSummary[]> => {
    const startedUserId = getState().auth.user?.id ?? null;
    dispatch(fileGroupsFetch());
    try {
      const data = await apiFetch<{ groups: FileGroupSummary[] }>(API, {
        cache: 'no-store',
        credentials: 'include',
        headers: authHeaders(getState().auth.accessToken),
        ...(options?.silent ? { isCustomErrorHandler: true } : {}),
      });
      if (isSameSession(getState, startedUserId)) {
        dispatch(fileGroupsFetched(data.groups));
      }
      return data.groups;
    } catch (error: unknown) {
      if (isSameSession(getState, startedUserId)) {
        const message = error instanceof Error ? error.message : 'Не удалось загрузить каталоги';
        dispatch(fileGroupsFetchError(message));
      }
      throw error;
    }
  };

export const createFileGroupThunk = (name: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<FileGroupSummary> => {
    const startedUserId = getState().auth.user?.id ?? null;
    const data = await apiFetch<{ group: FileGroupSummary }>(API, {
      method: 'POST',
      cache: 'no-store',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken, true),
      body: JSON.stringify({ name }),
    });
    if (isSameSession(getState, startedUserId)) {
      dispatch(fileGroupCreated(data.group));
    }
    return data.group;
  };

export const fetchFileGroupDetail = (
  groupId: number,
  folderId?: number,
  options?: { silent?: boolean },
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<FileGroupDetail> => {
    const startedUserId = getState().auth.user?.id ?? null;
    const query = folderId ? new URLSearchParams({ folderId: String(folderId) }) : undefined;
    const detail = await apiFetch<FileGroupDetail>(groupUrl(groupId, '', query), {
      cache: 'no-store',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken),
      ...(options?.silent ? { isCustomErrorHandler: true } : {}),
    });
    if (isSameSession(getState, startedUserId)) {
      dispatch(fileGroupDetailUpdated(detail));
    }
    return detail;
  };

export const fetchFileGroupFoldersThunk = (
  groupId: number,
  options?: { force?: boolean; silent?: boolean },
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<FileGroupFolderItem[]> => {
    const state = getState().fileGroups;
    if (!options?.force) {
      const existing = state.foldersByGroup[groupId] ?? state.detailsById[groupId]?.folders;
      if (existing) {
        return existing;
      }
    }

    const startedUserId = getState().auth.user?.id ?? null;
    const key = `${startedUserId ?? 'anon'}:${groupId}`;
    const pending = inFlightFolders.get(key);
    if (!options?.force && pending) {
      return pending;
    }

    dispatch(fileGroupFoldersFetch(groupId));

    const promise = apiFetch<{ folders: FileGroupFolderItem[] }>(groupUrl(groupId, '/folders'), {
      cache: 'no-store',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken),
      ...(options?.silent !== false ? { isCustomErrorHandler: true } : {}),
    })
      .then((data) => {
        if (inFlightFolders.get(key) === promise && isSameSession(getState, startedUserId)) {
          dispatch(fileGroupFoldersFetched({ groupId, folders: data.folders }));
        }
        return data.folders;
      })
      .catch((error: unknown) => {
        if (inFlightFolders.get(key) === promise && isSameSession(getState, startedUserId)) {
          dispatch(fileGroupFoldersFetchError(groupId));
        }
        throw error;
      })
      .finally(() => {
        if (inFlightFolders.get(key) === promise) {
          inFlightFolders.delete(key);
        }
      });

    inFlightFolders.set(key, promise);
    return promise;
  };

export const renameFileGroupThunk = (groupId: number, name: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const startedUserId = getState().auth.user?.id ?? null;
    await apiFetch(groupUrl(groupId), {
      method: 'PATCH',
      cache: 'no-store',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken, true),
      body: JSON.stringify({ name }),
    });
    if (isSameSession(getState, startedUserId)) {
      dispatch(fileGroupRenamed({ groupId, name }));
    }
  };

export const deleteFileGroupThunk = (groupId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const startedUserId = getState().auth.user?.id ?? null;
    await apiFetch(groupUrl(groupId), {
      method: 'DELETE',
      cache: 'no-store',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken),
    });
    if (isSameSession(getState, startedUserId)) {
      dispatch(fileGroupRemoved(groupId));
    }
  };

/** Участник убирает себя; ответ 204. */
export const leaveFileGroupThunk = (groupId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const startedUserId = getState().auth.user?.id ?? null;
    if (startedUserId == null) {
      throw new Error('not authenticated');
    }
    await apiFetch(groupUrl(groupId, `/members/${startedUserId}`), {
      method: 'DELETE',
      cache: 'no-store',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken),
    });
    if (isSameSession(getState, startedUserId)) {
      dispatch(fileGroupRemoved(groupId));
    }
  };

export const addFileGroupMemberThunk = (groupId: number, userId: number, folderId?: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<FileGroupDetail> => {
    const startedUserId = getState().auth.user?.id ?? null;
    const detail = await apiFetch<FileGroupDetail>(groupUrl(groupId, '/members'), {
      method: 'POST',
      cache: 'no-store',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken, true),
      body: JSON.stringify({ userId, folderId: folderId ?? 0 }),
    });
    if (isSameSession(getState, startedUserId)) {
      dispatch(fileGroupDetailUpdated(detail));
    }
    return detail;
  };

export const setFileGroupMemberUploadThunk = (
  groupId: number,
  userId: number,
  canUpload: boolean,
  folderId?: number,
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<FileGroupDetail> => {
    const startedUserId = getState().auth.user?.id ?? null;
    const detail = await apiFetch<FileGroupDetail>(groupUrl(groupId, `/members/${userId}`), {
      method: 'PATCH',
      cache: 'no-store',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken, true),
      body: JSON.stringify({ canUpload, folderId: folderId ?? 0 }),
    });
    if (isSameSession(getState, startedUserId)) {
      dispatch(fileGroupDetailUpdated(detail));
    }
    return detail;
  };

export const removeFileGroupMemberThunk = (groupId: number, userId: number, folderId?: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<FileGroupDetail> => {
    const startedUserId = getState().auth.user?.id ?? null;
    const query = folderId ? new URLSearchParams({ folderId: String(folderId) }) : undefined;
    const detail = await apiFetch<FileGroupDetail>(
      groupUrl(groupId, `/members/${userId}`, query),
      {
        method: 'DELETE',
        cache: 'no-store',
        credentials: 'include',
        headers: authHeaders(getState().auth.accessToken),
      },
    );
    if (isSameSession(getState, startedUserId)) {
      dispatch(fileGroupDetailUpdated(detail));
    }
    return detail;
  };

export const createFileGroupFolderThunk = (
  groupId: number,
  name: string,
  parentId?: number,
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<FileGroupDetail> => {
    const startedUserId = getState().auth.user?.id ?? null;
    const detail = await apiFetch<FileGroupDetail>(groupUrl(groupId, '/folders'), {
      method: 'POST',
      cache: 'no-store',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken, true),
      body: JSON.stringify({ name, parentId: parentId ?? 0 }),
    });
    if (isSameSession(getState, startedUserId)) {
      dispatch(fileGroupDetailUpdated(detail));
    }
    return detail;
  };

export const renameFileGroupFolderThunk = (groupId: number, folderId: number, name: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<FileGroupDetail> => {
    const startedUserId = getState().auth.user?.id ?? null;
    const detail = await apiFetch<FileGroupDetail>(groupUrl(groupId, `/folders/${folderId}`), {
      method: 'PATCH',
      cache: 'no-store',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken, true),
      body: JSON.stringify({ name }),
    });
    if (isSameSession(getState, startedUserId)) {
      dispatch(fileGroupDetailUpdated(detail));
    }
    return detail;
  };

export const deleteFileGroupFolderThunk = (groupId: number, folderId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<FileGroupDetail> => {
    const startedUserId = getState().auth.user?.id ?? null;
    const detail = await apiFetch<FileGroupDetail>(groupUrl(groupId, `/folders/${folderId}`), {
      method: 'DELETE',
      cache: 'no-store',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken),
    });
    if (isSameSession(getState, startedUserId)) {
      dispatch(fileGroupDetailUpdated(detail));
    }
    return detail;
  };

export const transferFileGroupItemsThunk = (
  groupId: number,
  payload: FileGroupTransferPayload,
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<FileGroupTransferResponse> => {
    const startedUserId = getState().auth.user?.id ?? null;
    const res = await apiFetch<FileGroupTransferResponse>(groupUrl(groupId, '/transfer'), {
      method: 'POST',
      cache: 'no-store',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken, true),
      body: JSON.stringify(payload),
    });
    if (isSameSession(getState, startedUserId)) {
      dispatch(fileGroupDetailUpdated(res));
      if (payload.targetGroupId !== groupId) {
        dispatch(
          fileGroupDetailInvalidated({
            groupId: payload.targetGroupId,
            bumpFolderCount: (payload.folderIds?.length ?? 0) > 0,
          }),
        );
        if (getState().fileGroups.expandedGroupIds.includes(payload.targetGroupId)) {
          void dispatch(fetchFileGroupFoldersThunk(payload.targetGroupId, { force: true })).catch(
            () => undefined,
          );
        }
      }
    }
    return res;
  };

export const renameFileGroupFileThunk = (
  groupId: number,
  fileId: number,
  name: string,
  folderId?: number,
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<FileGroupRenameFileResponse> => {
    const startedUserId = getState().auth.user?.id ?? null;
    const query = folderId ? new URLSearchParams({ folderId: String(folderId) }) : undefined;
    const res = await apiFetch<FileGroupRenameFileResponse>(
      groupUrl(groupId, `/files/${fileId}`, query),
      {
        method: 'PATCH',
        cache: 'no-store',
        credentials: 'include',
        headers: authHeaders(getState().auth.accessToken, true),
        body: JSON.stringify({ name }),
      },
    );
    if (isSameSession(getState, startedUserId)) {
      dispatch(fileGroupDetailUpdated(res));
    }
    return res;
  };

export const uploadFileGroupFileThunk = (
  groupId: number,
  file: File,
  folderId?: number,
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<FileGroupUploadFileResponse> => {
    const startedUserId = getState().auth.user?.id ?? null;
    const body = new FormData();
    body.append('file', file);
    if (folderId) {
      body.append('folderId', String(folderId));
    }
    const res = await apiFetch<FileGroupUploadFileResponse>(groupUrl(groupId, '/files'), {
      method: 'POST',
      cache: 'no-store',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken),
      body,
    });
    if (isSameSession(getState, startedUserId)) {
      dispatch(fileGroupDetailUpdated(res));
    }
    return res;
  };

export const createFileGroupFileThunk = (
  groupId: number,
  format: FileGroupCreatableFormat,
  name: string,
  folderId?: number,
  options?: FileGroupCreateFileOptions,
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<FileGroupCreateFileResponse> => {
    const startedUserId = getState().auth.user?.id ?? null;
    const res = await apiFetch<FileGroupCreateFileResponse>(groupUrl(groupId, '/files/create'), {
      method: 'POST',
      cache: 'no-store',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken, true),
      body: JSON.stringify({
        format,
        name,
        folderId: folderId ?? 0,
        ...(options?.template
          ? { template: options.template, autofill: options.autofill ?? true }
          : {}),
      }),
    });
    if (isSameSession(getState, startedUserId)) {
      dispatch(fileGroupDetailUpdated(res));
    }
    return res;
  };

export const deleteFileGroupFileThunk = (
  groupId: number,
  fileId: number,
  folderId?: number,
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<FileGroupDetail> => {
    const startedUserId = getState().auth.user?.id ?? null;
    const query = folderId ? new URLSearchParams({ folderId: String(folderId) }) : undefined;
    const detail = await apiFetch<FileGroupDetail>(groupUrl(groupId, `/files/${fileId}`, query), {
      method: 'DELETE',
      cache: 'no-store',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken),
    });
    if (isSameSession(getState, startedUserId)) {
      dispatch(fileGroupDetailUpdated(detail));
    }
    return detail;
  };

export const saveFileGroupWritersThunk = (
  groupId: number,
  fileId: number,
  userIds: number[],
  folderId?: number,
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<FileGroupDetail> => {
    const startedUserId = getState().auth.user?.id ?? null;
    const query = folderId ? new URLSearchParams({ folderId: String(folderId) }) : undefined;
    const detail = await apiFetch<FileGroupDetail>(
      groupUrl(groupId, `/files/${fileId}/writers`, query),
      {
        method: 'PUT',
        cache: 'no-store',
        credentials: 'include',
        headers: authHeaders(getState().auth.accessToken, true),
        body: JSON.stringify({ userIds }),
      },
    );
    if (isSameSession(getState, startedUserId)) {
      dispatch(fileGroupDetailUpdated(detail));
    }
    return detail;
  };

export const searchFileGroupUsersThunk = (query: string) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<FileGroupUser[]> => {
    const params = new URLSearchParams({ query });
    const data = await apiFetch<{ users: FileGroupUser[] }>(
      `/spa/api/documents-flow/users/search?${params.toString()}`,
      {
        cache: 'no-store',
        credentials: 'include',
        headers: authHeaders(getState().auth.accessToken),
      },
    );
    return data.users;
  };

export const openFileGroupEditorThunk = (groupId: number, fileId: number, refresh = false) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<FileGroupEditorOpen> =>
    apiFetch<FileGroupEditorOpen>(groupUrl(groupId, `/files/${fileId}/editor`), {
      method: 'POST',
      cache: 'no-store',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken, refresh),
      body: refresh ? JSON.stringify({ refresh: true }) : undefined,
    });

export const saveFileGroupEditorThunk = (
  groupId: number,
  fileId: number,
  session: Pick<FileGroupEditorOpen, 'token' | 'mode' | 'config'>,
) =>
  async (
    _dispatch: AppDispatch,
    getState: () => RootState,
  ): Promise<{ saveId: string; saveAck: boolean }> =>
    apiFetch(groupUrl(groupId, `/files/${fileId}/editor/save`), {
      method: 'POST',
      cache: 'no-store',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken, true),
      body: JSON.stringify({
        key: session.config.document.key,
        mode: session.mode,
        token: session.token,
      }),
    });

export const fetchFileGroupEditorStatusThunk = (
  groupId: number,
  fileId: number,
  saveId: string,
) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<{ saveAck: boolean }> =>
    apiFetch(groupUrl(groupId, `/files/${fileId}/editor`, new URLSearchParams({ saveId })), {
      cache: 'no-store',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken),
    });

export const fetchFileGroupExcalidrawThunk = (groupId: number, fileId: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<FileGroupExcalidrawFile> => {
    const data = await apiFetch<{ file: FileGroupExcalidrawFile }>(
      groupUrl(groupId, `/files/${fileId}/excalidraw`),
      {
        cache: 'no-store',
        credentials: 'include',
        headers: authHeaders(getState().auth.accessToken),
        isCustomErrorHandler: true,
      },
    );
    return data.file;
  };

export const saveFileGroupExcalidrawThunk = (
  groupId: number,
  fileId: number,
  scene: FileGroupExcalidrawScene,
) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    await apiFetch<void>(groupUrl(groupId, `/files/${fileId}/excalidraw`), {
      method: 'PUT',
      cache: 'no-store',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken, true),
      body: JSON.stringify(scene),
      isCustomErrorHandler: true,
    });
  };
