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

function folderQuery(folderId?: number): URLSearchParams | undefined {
  return folderId ? new URLSearchParams({ folderId: String(folderId) }) : undefined;
}

function isSameSession(getState: () => RootState, startedUserId: number | null): boolean {
  return (getState().auth.user?.id ?? null) === startedUserId;
}

type FgRequestOptions = {
  method?: string;
  jsonBody?: unknown;
  formBody?: FormData;
  silent?: boolean;
};

function fgFetch<T>(
  getState: () => RootState,
  url: string,
  options: FgRequestOptions = {},
): Promise<T> {
  const hasJson = options.jsonBody !== undefined;
  return apiFetch<T>(url, {
    ...(options.method ? { method: options.method } : {}),
    cache: 'no-store',
    credentials: 'include',
    headers: authHeaders(getState().auth.accessToken, hasJson),
    ...(hasJson ? { body: JSON.stringify(options.jsonBody) } : {}),
    ...(options.formBody ? { body: options.formBody } : {}),
    ...(options.silent ? { isCustomErrorHandler: true } : {}),
  });
}

function fgDetailMutation<T extends FileGroupDetail>(url: string, options: FgRequestOptions = {}) {
  return async (dispatch: AppDispatch, getState: () => RootState): Promise<T> => {
    const startedUserId = getState().auth.user?.id ?? null;
    const detail = await fgFetch<T>(getState, url, options);
    if (isSameSession(getState, startedUserId)) {
      dispatch(fileGroupDetailUpdated(detail));
    }
    return detail;
  };
}

/** Дедупликация параллельных `GET /{id}/folders` в рамках одной активной сессии. */
const inFlightFolders = new Map<string, Promise<FileGroupFolderItem[]>>();

export const fetchFileGroupsList = () =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<FileGroupSummary[]> => {
    const startedUserId = getState().auth.user?.id ?? null;
    dispatch(fileGroupsFetch());
    try {
      const data = await fgFetch<{ groups: FileGroupSummary[] }>(getState, API);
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
    const data = await fgFetch<{ group: FileGroupSummary }>(getState, API, {
      method: 'POST',
      jsonBody: { name },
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
  fgDetailMutation<FileGroupDetail>(groupUrl(groupId, '', folderQuery(folderId)), {
    silent: options?.silent,
  });

export const fetchFileGroupFoldersThunk = (
  groupId: number,
  options?: { force?: boolean; silent?: boolean },
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<FileGroupFolderItem[]> => {
    const state = getState().fileGroups;
    if (!options?.force) {
      const existing = state.foldersByGroup[groupId] ?? state.detailsById[groupId]?.folders;
      if (existing) return existing;
    }

    const startedUserId = getState().auth.user?.id ?? null;
    const key = `${startedUserId ?? 'anon'}:${groupId}`;
    const pending = inFlightFolders.get(key);
    if (!options?.force && pending) return pending;

    dispatch(fileGroupFoldersFetch(groupId));

    const promise = fgFetch<{ folders: FileGroupFolderItem[] }>(
      getState,
      groupUrl(groupId, '/folders'),
      { silent: options?.silent !== false },
    )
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
        if (inFlightFolders.get(key) === promise) inFlightFolders.delete(key);
      });

    inFlightFolders.set(key, promise);
    return promise;
  };

export const renameFileGroupThunk = (groupId: number, name: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const startedUserId = getState().auth.user?.id ?? null;
    await fgFetch(getState, groupUrl(groupId), { method: 'PATCH', jsonBody: { name } });
    if (isSameSession(getState, startedUserId)) {
      dispatch(fileGroupRenamed({ groupId, name }));
    }
  };

export const deleteFileGroupThunk = (groupId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const startedUserId = getState().auth.user?.id ?? null;
    await fgFetch(getState, groupUrl(groupId), { method: 'DELETE' });
    if (isSameSession(getState, startedUserId)) {
      dispatch(fileGroupRemoved(groupId));
    }
  };

/** Участник убирает себя; ответ 204. */
export const leaveFileGroupThunk = (groupId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const startedUserId = getState().auth.user?.id ?? null;
    if (startedUserId == null) throw new Error('not authenticated');
    await fgFetch(getState, groupUrl(groupId, `/members/${startedUserId}`), { method: 'DELETE' });
    if (isSameSession(getState, startedUserId)) {
      dispatch(fileGroupRemoved(groupId));
    }
  };

export const addFileGroupMemberThunk = (groupId: number, userId: number, folderId?: number) =>
  fgDetailMutation<FileGroupDetail>(groupUrl(groupId, '/members'), {
    method: 'POST',
    jsonBody: { userId, folderId: folderId ?? 0 },
  });

export const setFileGroupMemberUploadThunk = (
  groupId: number,
  userId: number,
  canUpload: boolean,
  folderId?: number,
) =>
  fgDetailMutation<FileGroupDetail>(groupUrl(groupId, `/members/${userId}`), {
    method: 'PATCH',
    jsonBody: { canUpload, folderId: folderId ?? 0 },
  });

export const removeFileGroupMemberThunk = (groupId: number, userId: number, folderId?: number) =>
  fgDetailMutation<FileGroupDetail>(groupUrl(groupId, `/members/${userId}`, folderQuery(folderId)), {
    method: 'DELETE',
  });

export const createFileGroupFolderThunk = (groupId: number, name: string, parentId?: number) =>
  fgDetailMutation<FileGroupDetail>(groupUrl(groupId, '/folders'), {
    method: 'POST',
    jsonBody: { name, parentId: parentId ?? 0 },
  });

export const renameFileGroupFolderThunk = (groupId: number, folderId: number, name: string) =>
  fgDetailMutation<FileGroupDetail>(groupUrl(groupId, `/folders/${folderId}`), {
    method: 'PATCH',
    jsonBody: { name },
  });

export const deleteFileGroupFolderThunk = (groupId: number, folderId: number) =>
  fgDetailMutation<FileGroupDetail>(groupUrl(groupId, `/folders/${folderId}`), {
    method: 'DELETE',
  });

export const transferFileGroupItemsThunk = (groupId: number, payload: FileGroupTransferPayload) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<FileGroupTransferResponse> => {
    const startedUserId = getState().auth.user?.id ?? null;
    const res = await fgFetch<FileGroupTransferResponse>(getState, groupUrl(groupId, '/transfer'), {
      method: 'POST',
      jsonBody: payload,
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
  fgDetailMutation<FileGroupRenameFileResponse>(
    groupUrl(groupId, `/files/${fileId}`, folderQuery(folderId)),
    { method: 'PATCH', jsonBody: { name } },
  );

export const uploadFileGroupFileThunk = (groupId: number, file: File, folderId?: number) => {
  const formBody = new FormData();
  formBody.append('file', file);
  if (folderId) formBody.append('folderId', String(folderId));
  return fgDetailMutation<FileGroupUploadFileResponse>(groupUrl(groupId, '/files'), {
    method: 'POST',
    formBody,
  });
};

export const createFileGroupFileThunk = (
  groupId: number,
  format: FileGroupCreatableFormat,
  name: string,
  folderId?: number,
  options?: FileGroupCreateFileOptions,
) =>
  fgDetailMutation<FileGroupCreateFileResponse>(groupUrl(groupId, '/files/create'), {
    method: 'POST',
    jsonBody: {
      format,
      name,
      folderId: folderId ?? 0,
      ...(options?.template
        ? { template: options.template, autofill: options.autofill ?? true }
        : {}),
    },
  });

export const deleteFileGroupFileThunk = (groupId: number, fileId: number) =>
  fgDetailMutation<FileGroupDetail>(groupUrl(groupId, `/files/${fileId}`), {
    method: 'DELETE',
  });

export const saveFileGroupWritersThunk = (
  groupId: number,
  fileId: number,
  userIds: number[],
  folderId?: number,
) =>
  fgDetailMutation<FileGroupDetail>(
    groupUrl(groupId, `/files/${fileId}/writers`, folderQuery(folderId)),
    { method: 'PUT', jsonBody: { userIds } },
  );

export const searchFileGroupUsersThunk = (query: string) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<FileGroupUser[]> => {
    const params = new URLSearchParams({ query });
    const data = await fgFetch<{ users: FileGroupUser[] }>(
      getState,
      `/spa/api/documents-flow/users/search?${params.toString()}`,
    );
    return data.users;
  };

export const openFileGroupEditorThunk = (groupId: number, fileId: number, refresh = false) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<FileGroupEditorOpen> =>
    fgFetch<FileGroupEditorOpen>(getState, groupUrl(groupId, `/files/${fileId}/editor`), {
      method: 'POST',
      jsonBody: refresh ? { refresh: true } : undefined,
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
    fgFetch(getState, groupUrl(groupId, `/files/${fileId}/editor/save`), {
      method: 'POST',
      jsonBody: {
        key: session.config.document.key,
        mode: session.mode,
        token: session.token,
      },
    });

export const fetchFileGroupEditorStatusThunk = (groupId: number, fileId: number, saveId: string) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<{ saveAck: boolean }> =>
    fgFetch(
      getState,
      groupUrl(groupId, `/files/${fileId}/editor`, new URLSearchParams({ saveId })),
    );

export const fetchFileGroupExcalidrawThunk = (groupId: number, fileId: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<FileGroupExcalidrawFile> => {
    const data = await fgFetch<{ file: FileGroupExcalidrawFile }>(
      getState,
      groupUrl(groupId, `/files/${fileId}/excalidraw`),
      { silent: true },
    );
    return data.file;
  };

export const saveFileGroupExcalidrawThunk = (
  groupId: number,
  fileId: number,
  scene: FileGroupExcalidrawScene,
) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    await fgFetch<void>(getState, groupUrl(groupId, `/files/${fileId}/excalidraw`), {
      method: 'PUT',
      jsonBody: scene,
      silent: true,
    });
  };
