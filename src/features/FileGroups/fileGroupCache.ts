import type { FileGroupDetail, FileGroupSummary } from './api';

/**
 * Клиентский кэш списка каталогов и открытых деталей.
 * При переключении между `/file-groups` и `/file-groups/[id]` интерфейс
 * сразу рисует актуальное состояние без мелькания скелетона и обновляется в фоне.
 */
let cachedGroups: FileGroupSummary[] | null = null;
const cachedDetails = new Map<number, FileGroupDetail>();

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
  cachedDetails.delete(groupId);
}

export function getCachedFileGroupDetail(groupId: number): FileGroupDetail | null {
  return cachedDetails.get(groupId) ?? null;
}

export function setCachedFileGroupDetail(detail: FileGroupDetail): void {
  cachedDetails.set(detail.group.id, detail);
}
