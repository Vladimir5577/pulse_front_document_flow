import {
  fetchFileGroupFolders,
  type FileGroupDetail,
  type FileGroupFolderItem,
  type FileGroupSummary,
} from './api';

/**
 * Клиентский кэш списка каталогов, открытых деталей и лёгких деревьев папок.
 * Параллельные запросы папок для одного каталога дедуплицируются через `inFlightFolders`.
 */
let cachedGroups: FileGroupSummary[] | null = null;
const cachedDetails = new Map<number, FileGroupDetail>();
const cachedFolders = new Map<number, FileGroupFolderItem[]>();
const inFlightFolders = new Map<number, Promise<FileGroupFolderItem[]>>();
const detailListeners = new Set<(groupId: number) => void>();
const expandedGroupIds = new Set<number>();
const expandedFolderIds = new Set<number>();

function notifyDetailChange(groupId: number): void {
  for (const listener of detailListeners) {
    listener(groupId);
  }
}

export function subscribeFileGroupDetailCache(listener: (groupId: number) => void): () => void {
  detailListeners.add(listener);
  return () => {
    detailListeners.delete(listener);
  };
}

export function getCachedFileGroups(): FileGroupSummary[] | null {
  return cachedGroups;
}

export function setCachedFileGroups(groups: FileGroupSummary[]): void {
  cachedGroups = groups;
}

export function updateCachedFileGroupSummary(
  groupId: number,
  updater: (group: FileGroupSummary) => FileGroupSummary,
): void {
  if (!cachedGroups) return;
  cachedGroups = cachedGroups.map((item) => (item.id === groupId ? updater(item) : item));
}

export function removeCachedFileGroup(groupId: number): void {
  if (cachedGroups) {
    cachedGroups = cachedGroups.filter((item) => item.id !== groupId);
  }
  const deletedFolders = cachedFolders.get(groupId) ?? cachedDetails.get(groupId)?.folders;
  if (deletedFolders) {
    for (const folder of deletedFolders) {
      expandedFolderIds.delete(folder.id);
    }
  }
  expandedGroupIds.delete(groupId);
  cachedDetails.delete(groupId);
  cachedFolders.delete(groupId);
  inFlightFolders.delete(groupId);
  notifyDetailChange(groupId);
}

export function getCachedFileGroupDetail(groupId: number): FileGroupDetail | null {
  return cachedDetails.get(groupId) ?? null;
}

export function setCachedFileGroupDetail(detail: FileGroupDetail): void {
  cachedDetails.set(detail.group.id, detail);
  cachedFolders.set(detail.group.id, detail.folders);
  updateCachedFileGroupSummary(detail.group.id, (item) => ({
    ...item,
    name: detail.group.name,
    memberCount: detail.members.length,
    folderCount: detail.folders.length,
  }));
  notifyDetailChange(detail.group.id);
}

export function getCachedFileGroupFolders(groupId: number): FileGroupFolderItem[] | null {
  return cachedFolders.get(groupId) ?? cachedDetails.get(groupId)?.folders ?? null;
}

export function setCachedFileGroupFolders(
  groupId: number,
  folders: FileGroupFolderItem[],
): void {
  cachedFolders.set(groupId, folders);
  updateCachedFileGroupSummary(groupId, (item) => ({
    ...item,
    folderCount: folders.length,
  }));
  notifyDetailChange(groupId);
}

/**
 * Загружает только список папок каталога (без файлов и превью).
 * Повторный вызов, пока запрос в полёте, переиспользует тот же Promise.
 */
export function loadFileGroupFolders(
  groupId: number,
  options?: { force?: boolean },
): Promise<FileGroupFolderItem[]> {
  if (!options?.force) {
    const existing = getCachedFileGroupFolders(groupId);
    if (existing) {
      return Promise.resolve(existing);
    }
  }
  const pending = inFlightFolders.get(groupId);
  if (pending) {
    return pending;
  }
  const promise = fetchFileGroupFolders(groupId, { silent: true })
    .then((folders) => {
      setCachedFileGroupFolders(groupId, folders);
      return folders;
    })
    .finally(() => {
      if (inFlightFolders.get(groupId) === promise) {
        inFlightFolders.delete(groupId);
      }
    });
  inFlightFolders.set(groupId, promise);
  return promise;
}

export function invalidateCachedFileGroupDetail(groupId: number): void {
  cachedDetails.delete(groupId);
  cachedFolders.delete(groupId);
  notifyDetailChange(groupId);
}

export function getCachedExpandedGroupIds(): Set<number> {
  return new Set(expandedGroupIds);
}

export function setCachedExpandedGroupIds(next: ReadonlySet<number>): void {
  expandedGroupIds.clear();
  for (const id of next) expandedGroupIds.add(id);
}

export function getCachedExpandedFolderIds(): Set<number> {
  return new Set(expandedFolderIds);
}

export function setCachedExpandedFolderIds(next: ReadonlySet<number>): void {
  expandedFolderIds.clear();
  for (const id of next) expandedFolderIds.add(id);
}
