import { toast } from '@/components/Toast';
import { downloadAuthedFile, fetchAuthedBlob } from '@/lib/download';
import {
  fetchFileGroupsList,
  uploadFileGroupFileThunk,
} from '@/redux/fileGroups/fileGroupsThunk';
import { store } from '@/redux/store';
import type { FileGroupFileItem } from '@/types/features/fileGroups';

import { MAX_FILE_BYTES } from './fileGroupUtils';

export type {
  FileGroupCreatableFormat,
  FileGroupCreateFileOptions,
  FileGroupCreateFileResponse,
  FileGroupDetail,
  FileGroupEditorOpen,
  FileGroupExcalidrawFile,
  FileGroupExcalidrawScene,
  FileGroupFileItem,
  FileGroupFolderItem,
  FileGroupMember,
  FileGroupRenameFileResponse,
  FileGroupSummary,
  FileGroupTransferMode,
  FileGroupTransferPayload,
  FileGroupTransferResponse,
  FileGroupUploadFileResponse,
  FileGroupUser,
} from '@/types/features/fileGroups';

const API = '/spa/api/file-groups';

export function fileGroupFileContentUrl(groupId: number, fileId: number): string {
  return `${API}/${groupId}/files/${fileId}/content`;
}

export async function downloadFileGroupFile(
  groupId: number,
  fileId: number,
  filename: string,
): Promise<void> {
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

async function resolvePersonalGroupId(): Promise<number | null> {
  const existing = store.getState().fileGroups.groups.find((group) => group.personal);
  if (existing) return existing.id;
  const groups = await store.dispatch(fetchFileGroupsList());
  return groups.find((group) => group.personal)?.id ?? null;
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
    const res = await store.dispatch(uploadFileGroupFileThunk(groupId, file));
    if (res.uploadedFileName && res.uploadedFileName !== filename) {
      toast.success(`Сохранено в «Мои файлы» как «${res.uploadedFileName}»`);
    } else {
      toast.success('Сохранено в «Мои файлы»');
    }
    return true;
  } catch {
    return false;
  }
}
