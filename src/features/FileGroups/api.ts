import { toast } from '@/components/Toast';
import { apiFetch } from '@/lib/api';
import { downloadAuthedFile, fetchAuthedBlob } from '@/lib/download';
import { store } from '@/redux/store';
import type { DocumentOfficeTemplate } from '@/types/features/documentsFlow';

import { MAX_FILE_BYTES } from './fileGroupUtils';

export type FileGroupUser = {
  id: number;
  fullName: string;
};

export type FileGroupMember = FileGroupUser & {
  canUpload: boolean;
};

export type FileGroupSummary = {
  id: number;
  name: string;
  isOwner: boolean;
  canUpload?: boolean;
  personal?: boolean;
  memberCount: number;
  folderCount?: number;
  createdAt: string;
  owner: FileGroupUser;
};

export type FileGroupFolderItem = {
  id: number;
  name: string;
  /** null — папка лежит в корне каталога. */
  parentId: number | null;
};

export type FileGroupFileItem = {
  id: number;
  name: string;
  size: number;
  canWrite: boolean;
  canRename?: boolean;
  /** null — файл лежит в корне каталога. */
  folderId: number | null;
  /** Кто загрузил. У файлов создателя каталога — null. */
  authorId: number | null;
  writers: FileGroupUser[];
  /** imgproxy для картинок; иначе null. */
  previewUrl: string | null;
};

export type FileGroupDetail = {
  group: {
    id: number;
    name: string;
    isOwner: boolean;
    canUpload: boolean;
    owner: FileGroupUser;
    createdAt: string;
    /** Личный каталог «Мои файлы»: без участников, переименования и удаления. */
    personal?: boolean;
  };
  folderId: number | null;
  breadcrumbs: FileGroupFolderItem[];
  folders: FileGroupFolderItem[];
  files: FileGroupFileItem[];
  members: FileGroupMember[];
};

export type FileGroupCreatableFormat = 'excalidraw' | 'docx' | 'xlsx' | 'pptx' | 'pdf';

export type FileGroupCreateFileResponse = FileGroupDetail & {
  createdFileId: number;
  createdFileName?: string;
};

export type FileGroupUploadFileResponse = FileGroupDetail & {
  uploadedFileName?: string;
};

export type FileGroupMoveFolderResponse = FileGroupDetail & {
  movedFolderName?: string;
};

export type FileGroupMoveFileResponse = FileGroupDetail & {
  movedFileName?: string;
};

export type FileGroupRenameFileResponse = FileGroupDetail & {
  renamedFileName?: string;
};

export type FileGroupTransferMode = 'copy' | 'move';

export type FileGroupTransferPayload = {
  mode: FileGroupTransferMode;
  fileIds?: number[];
  folderIds?: number[];
  targetGroupId: number;
  targetFolderId: number | null;
  sourceFolderId?: number;
};

export type FileGroupTransferResponse = FileGroupDetail & {
  mode: FileGroupTransferMode;
  targetGroupId: number;
  targetFolderId: number | null;
  transferredCount: number;
  renamed?: string[];
};

export type FileGroupExcalidrawScene = {
  elements: unknown[];
  appState?: Record<string, unknown>;
  files: Record<string, unknown>;
};

export type FileGroupExcalidrawFile = {
  id: number;
  groupId: number;
  name: string;
  folderId: number | null;
  canWrite: boolean;
  canManage: boolean;
  me: FileGroupUser;
  scene: FileGroupExcalidrawScene;
};

export type FileGroupEditorOpen = {
  mode: 'edit' | 'view';
  token: string;
  config: {
    document: { key: string; title: string };
  } & Record<string, unknown>;
};

const API = '/spa/api/file-groups';

function authHeaders(json = false): HeadersInit {
  const accessToken = store.getState().auth.accessToken;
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

export async function fetchFileGroups(): Promise<FileGroupSummary[]> {
  const data = await apiFetch<{ groups: FileGroupSummary[] }>(API, {
    cache: 'no-store',
    credentials: 'include',
    headers: authHeaders(),
  });
  return data.groups;
}

export async function createFileGroup(name: string): Promise<FileGroupSummary> {
  const data = await apiFetch<{ group: FileGroupSummary }>(API, {
    method: 'POST',
    cache: 'no-store',
    credentials: 'include',
    headers: authHeaders(true),
    body: JSON.stringify({ name }),
  });
  return data.group;
}

export async function fetchFileGroup(
  groupId: number,
  folderId?: number,
  options?: { silent?: boolean },
): Promise<FileGroupDetail> {
  const query = folderId ? new URLSearchParams({ folderId: String(folderId) }) : undefined;
  return apiFetch<FileGroupDetail>(groupUrl(groupId, '', query), {
    cache: 'no-store',
    credentials: 'include',
    headers: authHeaders(),
    ...(options?.silent ? { isCustomErrorHandler: true } : {}),
  });
}

export async function fetchFileGroupFolders(
  groupId: number,
  options?: { silent?: boolean },
): Promise<FileGroupFolderItem[]> {
  const data = await apiFetch<{ folders: FileGroupFolderItem[] }>(groupUrl(groupId, '/folders'), {
    cache: 'no-store',
    credentials: 'include',
    headers: authHeaders(),
    ...(options?.silent ? { isCustomErrorHandler: true } : {}),
  });
  return data.folders;
}

export async function renameFileGroup(groupId: number, name: string): Promise<void> {
  await apiFetch(groupUrl(groupId), {
    method: 'PATCH',
    cache: 'no-store',
    credentials: 'include',
    headers: authHeaders(true),
    body: JSON.stringify({ name }),
  });
}

export async function deleteFileGroup(groupId: number): Promise<void> {
  await apiFetch(groupUrl(groupId), {
    method: 'DELETE',
    cache: 'no-store',
    credentials: 'include',
    headers: authHeaders(),
  });
}

export async function addFileGroupMember(groupId: number, userId: number, folderId?: number): Promise<FileGroupDetail> {
  return apiFetch<FileGroupDetail>(groupUrl(groupId, '/members'), {
    method: 'POST',
    cache: 'no-store',
    credentials: 'include',
    headers: authHeaders(true),
    body: JSON.stringify({ userId, folderId: folderId ?? 0 }),
  });
}

export async function setFileGroupMemberUpload(
  groupId: number,
  userId: number,
  canUpload: boolean,
  folderId?: number,
): Promise<FileGroupDetail> {
  return apiFetch<FileGroupDetail>(groupUrl(groupId, `/members/${userId}`), {
    method: 'PATCH',
    cache: 'no-store',
    credentials: 'include',
    headers: authHeaders(true),
    body: JSON.stringify({ canUpload, folderId: folderId ?? 0 }),
  });
}

export async function removeFileGroupMember(groupId: number, userId: number, folderId?: number): Promise<FileGroupDetail> {
  const query = folderId ? new URLSearchParams({ folderId: String(folderId) }) : undefined;
  return apiFetch<FileGroupDetail>(groupUrl(groupId, `/members/${userId}`, query), {
    method: 'DELETE',
    cache: 'no-store',
    credentials: 'include',
    headers: authHeaders(),
  });
}

/** Участник убирает себя; ответ 204. */
export async function leaveFileGroup(groupId: number): Promise<void> {
  const userId = store.getState().auth.user?.id;
  if (userId == null) {
    throw new Error('not authenticated');
  }
  await apiFetch(groupUrl(groupId, `/members/${userId}`), {
    method: 'DELETE',
    cache: 'no-store',
    credentials: 'include',
    headers: authHeaders(),
  });
}

export async function createFileGroupFolder(groupId: number, name: string, parentId?: number): Promise<FileGroupDetail> {
  return apiFetch<FileGroupDetail>(groupUrl(groupId, '/folders'), {
    method: 'POST',
    cache: 'no-store',
    credentials: 'include',
    headers: authHeaders(true),
    body: JSON.stringify({ name, parentId: parentId ?? 0 }),
  });
}

export async function renameFileGroupFolder(
  groupId: number,
  folderId: number,
  name: string,
): Promise<FileGroupDetail> {
  return apiFetch<FileGroupDetail>(groupUrl(groupId, `/folders/${folderId}`), {
    method: 'PATCH',
    cache: 'no-store',
    credentials: 'include',
    headers: authHeaders(true),
    body: JSON.stringify({ name }),
  });
}

export async function deleteFileGroupFolder(groupId: number, folderId: number): Promise<FileGroupDetail> {
  return apiFetch<FileGroupDetail>(groupUrl(groupId, `/folders/${folderId}`), {
    method: 'DELETE',
    cache: 'no-store',
    credentials: 'include',
    headers: authHeaders(),
  });
}

/** `parentId: null` — перенести папку в корень каталога. */
export async function moveFileGroupFolder(
  groupId: number,
  folderId: number,
  parentId: number | null,
): Promise<FileGroupMoveFolderResponse> {
  return apiFetch<FileGroupMoveFolderResponse>(groupUrl(groupId, `/folders/${folderId}/parent`), {
    method: 'PATCH',
    cache: 'no-store',
    credentials: 'include',
    headers: authHeaders(true),
    body: JSON.stringify({ parentId: parentId ?? 0 }),
  });
}

/** `folderId: null` — перенести файл в корень каталога. */
export async function moveFileGroupFile(
  groupId: number,
  fileId: number,
  folderId: number | null,
): Promise<FileGroupMoveFileResponse> {
  return apiFetch<FileGroupMoveFileResponse>(groupUrl(groupId, `/files/${fileId}/folder`), {
    method: 'PATCH',
    cache: 'no-store',
    credentials: 'include',
    headers: authHeaders(true),
    body: JSON.stringify({ folderId: folderId ?? 0 }),
  });
}

export async function transferFileGroupItems(
  groupId: number,
  payload: FileGroupTransferPayload,
): Promise<FileGroupTransferResponse> {
  return apiFetch<FileGroupTransferResponse>(groupUrl(groupId, '/transfer'), {
    method: 'POST',
    cache: 'no-store',
    credentials: 'include',
    headers: authHeaders(true),
    body: JSON.stringify(payload),
  });
}

export async function renameFileGroupFile(
  groupId: number,
  fileId: number,
  name: string,
  folderId?: number,
): Promise<FileGroupRenameFileResponse> {
  const query = folderId ? new URLSearchParams({ folderId: String(folderId) }) : undefined;
  return apiFetch<FileGroupRenameFileResponse>(groupUrl(groupId, `/files/${fileId}`, query), {
    method: 'PATCH',
    cache: 'no-store',
    credentials: 'include',
    headers: authHeaders(true),
    body: JSON.stringify({ name }),
  });
}

export async function uploadFileGroupFile(
  groupId: number,
  file: File,
  folderId?: number,
): Promise<FileGroupUploadFileResponse> {
  const body = new FormData();
  body.append('file', file);
  if (folderId) {
    body.append('folderId', String(folderId));
  }
  return apiFetch<FileGroupUploadFileResponse>(groupUrl(groupId, '/files'), {
    method: 'POST',
    cache: 'no-store',
    credentials: 'include',
    headers: authHeaders(),
    body,
  });
}

export async function createFileGroupFile(
  groupId: number,
  format: FileGroupCreatableFormat,
  name: string,
  folderId?: number,
  options?: { template?: DocumentOfficeTemplate; autofill?: boolean },
): Promise<FileGroupCreateFileResponse> {
  return apiFetch<FileGroupCreateFileResponse>(groupUrl(groupId, '/files/create'), {
    method: 'POST',
    cache: 'no-store',
    credentials: 'include',
    headers: authHeaders(true),
    body: JSON.stringify({
      format,
      name,
      folderId: folderId ?? 0,
      ...(options?.template
        ? { template: options.template, autofill: options.autofill ?? true }
        : {}),
    }),
  });
}

export async function deleteFileGroupFile(groupId: number, fileId: number, folderId?: number): Promise<FileGroupDetail> {
  const query = folderId ? new URLSearchParams({ folderId: String(folderId) }) : undefined;
  return apiFetch<FileGroupDetail>(groupUrl(groupId, `/files/${fileId}`, query), {
    method: 'DELETE',
    cache: 'no-store',
    credentials: 'include',
    headers: authHeaders(),
  });
}

export function fileGroupFileContentUrl(groupId: number, fileId: number): string {
  return groupUrl(groupId, `/files/${fileId}/content`);
}

export async function downloadFileGroupFile(groupId: number, fileId: number, filename: string): Promise<void> {
  await downloadAuthedFile(fileGroupFileContentUrl(groupId, fileId), filename);
}

export async function fetchFileGroupItemAsFile(
  groupId: number,
  item: Pick<FileGroupFileItem, 'id' | 'name'>,
): Promise<File> {
  const blob = await fetchAuthedBlob(fileGroupFileContentUrl(groupId, item.id));
  return new File([blob], item.name, {
    type: blob.type || 'application/octet-stream',
  });
}

let cachedPersonalGroup: { userId: number; groupId: number } | null = null;

async function resolvePersonalGroupId(): Promise<number | null> {
  const userId = store.getState().auth.user?.id ?? null;
  if (userId != null && cachedPersonalGroup?.userId === userId) {
    return cachedPersonalGroup.groupId;
  }
  const groups = await fetchFileGroups();
  const personal = groups.find((group) => group.personal);
  if (!personal) return null;
  if (userId != null) {
    cachedPersonalGroup = { userId, groupId: personal.id };
  }
  return personal.id;
}

/** Скачивает вложение по защищённому URL и загружает копию в корень личного каталога «Мои файлы». */
export async function saveUrlToPersonalFileGroup(
  downloadUrl: string,
  filename: string,
  knownSize?: number | null,
): Promise<boolean> {
  if (knownSize != null && knownSize > MAX_FILE_BYTES) {
    toast.error('Файл больше 10 МБ', {
      description: 'Каталог «Мои файлы» принимает файлы до 10 МБ.',
    });
    return false;
  }
  try {
    const [groupId, blob] = await Promise.all([
      resolvePersonalGroupId(),
      fetchAuthedBlob(downloadUrl),
    ]);
    if (groupId == null) {
      toast.error('Личный каталог «Мои файлы» недоступен');
      return false;
    }
    if (blob.size > MAX_FILE_BYTES) {
      toast.error('Файл больше 10 МБ', {
        description: 'Каталог «Мои файлы» принимает файлы до 10 МБ.',
      });
      return false;
    }
    const file = new File([blob], filename, {
      type: blob.type || 'application/octet-stream',
    });
    const res = await uploadFileGroupFile(groupId, file);
    if (res.uploadedFileName && res.uploadedFileName !== filename) {
      toast.success(`Сохранено в «Мои файлы» как «${res.uploadedFileName}»`);
    } else {
      toast.success('Сохранено в «Мои файлы»');
    }
    return true;
  } catch {
    cachedPersonalGroup = null;
    return false;
  }
}

export async function saveFileGroupWriters(
  groupId: number,
  fileId: number,
  userIds: number[],
  folderId?: number,
): Promise<FileGroupDetail> {
  const query = folderId ? new URLSearchParams({ folderId: String(folderId) }) : undefined;
  return apiFetch<FileGroupDetail>(groupUrl(groupId, `/files/${fileId}/writers`, query), {
    method: 'PUT',
    cache: 'no-store',
    credentials: 'include',
    headers: authHeaders(true),
    body: JSON.stringify({ userIds }),
  });
}

export async function searchFileGroupUsers(query: string): Promise<FileGroupUser[]> {
  const params = new URLSearchParams({ query });
  const data = await apiFetch<{ users: FileGroupUser[] }>(`/spa/api/documents-flow/users/search?${params.toString()}`, {
    cache: 'no-store',
    credentials: 'include',
    headers: authHeaders(),
  });
  return data.users;
}

export async function openFileGroupEditor(groupId: number, fileId: number, refresh = false): Promise<FileGroupEditorOpen> {
  return apiFetch<FileGroupEditorOpen>(groupUrl(groupId, `/files/${fileId}/editor`), {
    method: 'POST',
    cache: 'no-store',
    credentials: 'include',
    headers: {
      ...authHeaders(),
      ...(refresh ? { 'Content-Type': 'application/json' } : {}),
    },
    body: refresh ? JSON.stringify({ refresh: true }) : undefined,
  });
}

export async function saveFileGroupEditor(
  groupId: number,
  fileId: number,
  session: Pick<FileGroupEditorOpen, 'token' | 'mode' | 'config'>,
): Promise<{ saveId: string; saveAck: boolean }> {
  return apiFetch(groupUrl(groupId, `/files/${fileId}/editor/save`), {
    method: 'POST',
    cache: 'no-store',
    credentials: 'include',
    headers: authHeaders(true),
    body: JSON.stringify({
      key: session.config.document.key,
      mode: session.mode,
      token: session.token,
    }),
  });
}

export async function fetchFileGroupEditorStatus(
  groupId: number,
  fileId: number,
  saveId: string,
): Promise<{ saveAck: boolean }> {
  return apiFetch(
    groupUrl(groupId, `/files/${fileId}/editor`, new URLSearchParams({ saveId })),
    {
      cache: 'no-store',
      credentials: 'include',
      headers: authHeaders(),
    },
  );
}

export async function fetchFileGroupExcalidraw(
  groupId: number,
  fileId: number,
): Promise<FileGroupExcalidrawFile> {
  const data = await apiFetch<{ file: FileGroupExcalidrawFile }>(
    groupUrl(groupId, `/files/${fileId}/excalidraw`),
    {
      cache: 'no-store',
      credentials: 'include',
      headers: authHeaders(),
      isCustomErrorHandler: true,
    },
  );
  return data.file;
}

export async function saveFileGroupExcalidraw(
  groupId: number,
  fileId: number,
  scene: FileGroupExcalidrawScene,
): Promise<void> {
  await apiFetch<void>(groupUrl(groupId, `/files/${fileId}/excalidraw`), {
    method: 'PUT',
    cache: 'no-store',
    credentials: 'include',
    headers: authHeaders(true),
    body: JSON.stringify(scene),
    isCustomErrorHandler: true,
  });
}
