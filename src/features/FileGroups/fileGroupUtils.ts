import type { PromptOptions } from '@/components/Dialog/types';

import type { FileGroupFileItem, FileGroupFolderItem, FileGroupSummary } from './api';

/** Свой тип переноса внутри каталога. Не `Files`, иначе панель примет его за загрузку с диска. */
export const FILE_CARD_DRAG = 'application/x-file-group-file';

/** Офисные форматы открываются в OnlyOffice, .excalidraw — в Excalidraw, остальные — скачиваются. */
export const OFFICE_EXT = new Set(['docx', 'xlsx', 'pptx', 'pdf']);
export const IMAGE_EXT = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp']);
export const ARCHIVE_EXT = new Set(['zip', 'rar', '7z']);

/** Серверный лимит `FileGroupStorage::MAX_BYTES`; больше — не отправляем. */
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export const ACCEPTED_EXTENSIONS =
  '.excalidraw,.docx,.xlsx,.pptx,.pdf,.jpg,.jpeg,.png,.gif,.webp,.txt,.csv,.zip,.rar,.7z,.doc,.xls,.ppt';

export function fileExt(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot === -1 ? '' : name.slice(dot + 1).toLowerCase();
}

export function isOfficeFile(name: string): boolean {
  return OFFICE_EXT.has(fileExt(name));
}

export function isExcalidrawFile(name: string): boolean {
  return fileExt(name) === 'excalidraw';
}

export function isEditableFile(name: string): boolean {
  return isOfficeFile(name) || isExcalidrawFile(name);
}

export function isImageFile(name: string): boolean {
  return IMAGE_EXT.has(fileExt(name));
}

/** Быстрое превью в браузере (DialogDocxPreview / DialogXlsxPreview / DialogPdfPreview / DialogPptxPreview) без запуска OnlyOffice. */
export function isPreviewableOfficeFile(name: string): boolean {
  const kind = fileKind(name);
  return kind === 'word' || kind === 'excel' || kind === 'pdf' || fileExt(name) === 'pptx';
}

/** Семейство файла: по нему выбираются иконка и её цвет. */
export type FileKind = 'diagram' | 'word' | 'excel' | 'slides' | 'pdf' | 'image' | 'archive' | 'other';

export function fileKind(name: string): FileKind {
  const ext = fileExt(name);
  if (ext === 'excalidraw') return 'diagram';
  if (ext === 'doc' || ext === 'docx') return 'word';
  if (ext === 'xls' || ext === 'xlsx') return 'excel';
  if (ext === 'ppt' || ext === 'pptx') return 'slides';
  if (ext === 'pdf') return 'pdf';
  if (IMAGE_EXT.has(ext)) return 'image';
  if (ARCHIVE_EXT.has(ext)) return 'archive';
  return 'other';
}

export function formatFileSize(size: number): string {
  if (size < 1024) return `${size} Б`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} КБ`;
  return `${(size / (1024 * 1024)).toFixed(1)} МБ`;
}

/** Что произойдёт по клику: подпись кнопки в строке файла. */
export function fileActionLabel(file: FileGroupFileItem): string {
  if (isImageFile(file.name)) return 'Просмотреть';
  if (!isEditableFile(file.name)) return 'Скачать';
  return file.canWrite ? 'Редактировать' : 'Открыть';
}

/** Колонка «Тип»: расширение, без даты — её API не отдаёт. */
export function fileTypeLabel(name: string): string {
  const ext = fileExt(name);
  return ext ? ext.toUpperCase() : 'Файл';
}

/** Колонка «Доступ». У нередактируемых файлов правки нет. */
export function fileAccessLabel(file: FileGroupFileItem): string {
  if (!isEditableFile(file.name)) return '—';
  return file.canWrite ? 'Можно править' : 'Просмотр';
}

export type FileGroupContentView = 'list' | 'table' | 'icons-md' | 'icons-lg';
export type FileGroupSortKey = 'name' | 'type' | 'size';
export type FileGroupSortDir = 'asc' | 'desc';
export type FileGroupSort = { key: FileGroupSortKey; dir: FileGroupSortDir };

const CONTENT_VIEWS = new Set<FileGroupContentView>(['list', 'table', 'icons-md', 'icons-lg']);
const SORT_KEYS = new Set<FileGroupSortKey>(['name', 'type', 'size']);

export function readFileGroupContentView(raw: string | null): FileGroupContentView {
  return raw !== null && CONTENT_VIEWS.has(raw as FileGroupContentView)
    ? (raw as FileGroupContentView)
    : 'list';
}

export function readFileGroupSort(raw: string | null): FileGroupSort {
  const [key, dir] = raw?.split(':') ?? [];
  return {
    key: SORT_KEYS.has(key as FileGroupSortKey) ? (key as FileGroupSortKey) : 'name',
    dir: dir === 'desc' ? 'desc' : 'asc',
  };
}

export function formatFileGroupSort(sort: FileGroupSort): string {
  return `${sort.key}:${sort.dir}`;
}

function compareNames(a: string, b: string): number {
  return a.localeCompare(b, 'ru', { sensitivity: 'base', numeric: true });
}

function withDirection(dir: FileGroupSortDir, value: number): number {
  return dir === 'asc' ? value : -value;
}

function sortItems<T>(
  items: readonly T[],
  sort: FileGroupSort,
  primary: (item: T) => string | number,
  name: (item: T) => string,
): T[] {
  return [...items].sort((a, b) => {
    const left = primary(a);
    const right = primary(b);
    const byPrimary = typeof left === 'number' && typeof right === 'number'
      ? left - right
      : compareNames(String(left), String(right));
    if (byPrimary !== 0) return withDirection(sort.dir, byPrimary);
    return compareNames(name(a), name(b));
  });
}

/** Папки отдельно от файлов и всегда сверху. «Тип» у всех папок один, тогда по имени. */
export function sortFileGroupFolders(
  folders: readonly FileGroupFolderItem[],
  sort: FileGroupSort,
  childCount: (folderId: number) => number,
): FileGroupFolderItem[] {
  return sortItems(
    folders,
    sort,
    (folder) => {
      if (sort.key === 'size') return childCount(folder.id);
      if (sort.key === 'type') return 'Папка';
      return folder.name;
    },
    (folder) => folder.name,
  );
}

export function sortFileGroupFiles(
  files: readonly FileGroupFileItem[],
  sort: FileGroupSort,
): FileGroupFileItem[] {
  return sortItems(
    files,
    sort,
    (file) => {
      if (sort.key === 'size') return file.size;
      if (sort.key === 'type') return fileTypeLabel(file.name);
      return file.name;
    },
    (file) => file.name,
  );
}

/** Вторая строка строки файла: размер, права записи (в общих каталогах), кто может править. */
export function fileMetaLine(file: FileGroupFileItem, showAccess = true): string {
  const parts = [formatFileSize(file.size)];
  if (showAccess && isEditableFile(file.name)) {
    parts.push(file.canWrite ? 'можно править' : 'только просмотр');
  }
  if (showAccess && isEditableFile(file.name) && file.writers.length > 0) {
    parts.push(`пишут: ${file.writers.map((writer) => writer.fullName).join(', ')}`);
  }
  return parts.join(' · ');
}

export function plural(count: number, one: string, few: string, many: string): string {
  const n = Math.abs(count) % 100;
  const n1 = n % 10;
  if (n > 10 && n < 20) return many;
  if (n1 === 1) return one;
  if (n1 >= 2 && n1 <= 4) return few;
  return many;
}

export function membersLabel(count: number): string {
  return `${count} ${plural(count, 'участник', 'участника', 'участников')}`;
}

export function foldersLabel(count: number): string {
  return `${count} ${plural(count, 'папка', 'папки', 'папок')}`;
}

export function filesLabel(count: number): string {
  return `${count} ${plural(count, 'файл', 'файла', 'файлов')}`;
}

/** Узел дерева каталога: корень каталога, папка или файл. */
export type FileGroupTreeNode = {
  /** Ключ для FileTree: `root`, `f<id>` для папки, `d<id>` для файла. */
  id: string;
  name: string;
  kind: 'root' | 'folder' | 'file';
  /** Папка, в которой лежит узел; у корня и папок верхнего уровня — null. */
  parentId: number | null;
  file?: FileGroupFileItem;
  children?: FileGroupTreeNode[];
};

export const GROUP_ROOT_KEY = 'root';

export function folderKey(folderId: number): string {
  return `f${folderId}`;
}

export function fileKey(fileId: number): string {
  return `d${fileId}`;
}

/**
 * Папка по ключу узла: `null` — корень каталога, `undefined` — это файл.
 * По `undefined` отличаем «перенести в корень» от «цель не папка».
 */
export function folderIdFromKey(key: string): number | null | undefined {
  if (key === GROUP_ROOT_KEY) return null;
  if (!key.startsWith('f')) return undefined;
  const id = Number.parseInt(key.slice(1), 10);
  return Number.isFinite(id) && id > 0 ? id : undefined;
}

export function fileIdFromKey(key: string): number | undefined {
  if (!key.startsWith('d')) return undefined;
  const id = Number.parseInt(key.slice(1), 10);
  return Number.isFinite(id) && id > 0 ? id : undefined;
}

/**
 * Плоские списки папок и файлов → дерево с корнем-каталогом.
 * Дети идут в порядке сервера (по имени), папки перед файлами.
 */
export function buildGroupTree(
  groupName: string,
  folders: FileGroupFolderItem[],
  files: FileGroupFileItem[],
): FileGroupTreeNode {
  const foldersByParent = new Map<number | null, FileGroupFolderItem[]>();
  for (const folder of folders) {
    const list = foldersByParent.get(folder.parentId);
    if (list) list.push(folder);
    else foldersByParent.set(folder.parentId, [folder]);
  }
  const filesByParent = new Map<number | null, FileGroupFileItem[]>();
  for (const file of files) {
    const list = filesByParent.get(file.folderId);
    if (list) list.push(file);
    else filesByParent.set(file.folderId, [file]);
  }

  // ponytail: цикл в parent_id невозможен (бэк его не даёт), но без страховки битый
  // ответ вешает рендер — seen отсекает повторный заход в ту же папку.
  const seen = new Set<number>();
  const build = (parentId: number | null): FileGroupTreeNode[] => {
    const childFolders = (foldersByParent.get(parentId) ?? []).flatMap((folder) => {
      if (seen.has(folder.id)) return [];
      seen.add(folder.id);
      return [
        {
          id: folderKey(folder.id),
          name: folder.name,
          kind: 'folder' as const,
          parentId,
          children: build(folder.id),
        },
      ];
    });
    const childFiles = (filesByParent.get(parentId) ?? []).map((file) => ({
      id: fileKey(file.id),
      name: file.name,
      kind: 'file' as const,
      parentId,
      file,
    }));
    return [...childFolders, ...childFiles];
  };

  return { id: GROUP_ROOT_KEY, name: groupName, kind: 'root', parentId: null, children: build(null) };
}

/** Дерево только из папок (без файлов) для навигационной боковой панели. */
export function buildFolderTree(folders: FileGroupFolderItem[]): FileGroupTreeNode[] {
  const foldersByParent = new Map<number | null, FileGroupFolderItem[]>();
  for (const folder of folders) {
    const list = foldersByParent.get(folder.parentId);
    if (list) list.push(folder);
    else foldersByParent.set(folder.parentId, [folder]);
  }

  const seen = new Set<number>();
  const build = (parentId: number | null): FileGroupTreeNode[] =>
    (foldersByParent.get(parentId) ?? []).flatMap((folder) => {
      if (seen.has(folder.id)) return [];
      seen.add(folder.id);
      return [
        {
          id: folderKey(folder.id),
          name: folder.name,
          kind: 'folder' as const,
          parentId,
          children: build(folder.id),
        },
      ];
    });

  return build(null);
}

export type FlatFolderNode = {
  id: number;
  name: string;
  depth: number;
};

/** Плоский список папок с глубиной вложенности для списков выбора папки назначения. */
export function flattenFolderList(folders: readonly FileGroupFolderItem[]): FlatFolderNode[] {
  const byParent = new Map<number | null, FileGroupFolderItem[]>();
  for (const folder of folders) {
    const list = byParent.get(folder.parentId);
    if (list) list.push(folder);
    else byParent.set(folder.parentId, [folder]);
  }
  const result: FlatFolderNode[] = [];
  const seen = new Set<number>();
  const walk = (parentId: number | null, depth: number) => {
    for (const folder of byParent.get(parentId) ?? []) {
      if (seen.has(folder.id)) continue;
      seen.add(folder.id);
      result.push({ id: folder.id, name: folder.name, depth });
      walk(folder.id, depth + 1);
    }
  };
  walk(null, 0);
  return result;
}

/** Текстовый путь к каждой папке (`Договоры / 2026`) для отображения в результатах поиска. */
export function buildFolderPathMap(folders: readonly FileGroupFolderItem[]): Map<number, string> {
  const byId = new Map<number, FileGroupFolderItem>();
  for (const folder of folders) byId.set(folder.id, folder);

  const paths = new Map<number, string>();
  for (const folder of folders) {
    const parts: string[] = [];
    const seen = new Set<number>();
    let current: number | null = folder.id;
    while (current != null && !seen.has(current)) {
      seen.add(current);
      const node = byId.get(current);
      if (!node) break;
      parts.unshift(node.name);
      current = node.parentId;
    }
    paths.set(folder.id, parts.join(' / '));
  }
  return paths;
}

/** Все потомки папки (включая её саму) — чтобы не переместить папку внутрь себя. */
export function collectDescendantFolderIds(
  folders: readonly FileGroupFolderItem[],
  rootFolderId: number,
): Set<number> {
  const childrenByParent = new Map<number | null, number[]>();
  for (const folder of folders) {
    const list = childrenByParent.get(folder.parentId);
    if (list) list.push(folder.id);
    else childrenByParent.set(folder.parentId, [folder.id]);
  }

  const result = new Set<number>([rootFolderId]);
  const queue = [rootFolderId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const childId of childrenByParent.get(current) ?? []) {
      if (!result.has(childId)) {
        result.add(childId);
        queue.push(childId);
      }
    }
  }
  return result;
}

/** Все предки папки от ближайшего родителя к корню (без самой папки). */
export function collectAncestorFolderIds(
  folders: readonly FileGroupFolderItem[],
  folderId: number,
): number[] {
  const byId = new Map<number, FileGroupFolderItem>();
  for (const folder of folders) byId.set(folder.id, folder);

  const ancestors: number[] = [];
  const seen = new Set<number>([folderId]);
  let current = byId.get(folderId)?.parentId ?? null;
  while (current != null && !seen.has(current)) {
    seen.add(current);
    const parent = byId.get(current);
    if (!parent) break;
    ancestors.push(parent.id);
    current = parent.parentId;
  }
  return ancestors;
}

/** Фильтр по имени: оставляет совпадения и их предков, чтобы путь был виден. */
export function filterGroupTree(nodes: FileGroupTreeNode[], query: string): FileGroupTreeNode[] {
  const text = query.trim().toLowerCase();
  if (!text) return nodes;
  const walk = (node: FileGroupTreeNode): FileGroupTreeNode | null => {
    const children = node.children ? filterGroupTree(node.children, text) : undefined;
    const selfMatches = node.name.toLowerCase().includes(text);
    if (!selfMatches && (!children || children.length === 0)) return null;
    return children ? { ...node, children } : node;
  };
  return nodes.flatMap((node) => {
    const filtered = walk(node);
    return filtered ? [filtered] : [];
  });
}

export function collectFolderKeys(nodes: FileGroupTreeNode[]): string[] {
  return nodes.flatMap((node) =>
    node.kind === 'file' ? [] : [node.id, ...collectFolderKeys(node.children ?? [])],
  );
}

/** Путь от корня каталога до папки включительно; для `null` — только корень. */
export function findTreePath(
  root: FileGroupTreeNode,
  folderId: number | null,
): FileGroupTreeNode[] {
  const target = folderId === null ? GROUP_ROOT_KEY : folderKey(folderId);
  const walk = (node: FileGroupTreeNode, trail: FileGroupTreeNode[]): FileGroupTreeNode[] | null => {
    const next = [...trail, node];
    if (node.id === target) return next;
    for (const child of node.children ?? []) {
      const found = walk(child, next);
      if (found) return found;
    }
    return null;
  };
  return walk(root, []) ?? [root];
}

export function findTreeNode(root: FileGroupTreeNode, key: string): FileGroupTreeNode | undefined {
  if (root.id === key) return root;
  for (const child of root.children ?? []) {
    const found = findTreeNode(child, key);
    if (found) return found;
  }
  return undefined;
}

/**
 * Куда попадёт сброс на строку дерева: `number` — в папку, `null` — в корень каталога,
 * `undefined` — строка не из этого дерева.
 *
 * Порядок внутри папки задаёт сервер по имени, поэтому «на строку» и «между строками»
 * — одно и то же: папка принимает в себя, файл — в свою папку.
 */
export function dropTargetFolderId(
  node: FileGroupTreeNode | undefined,
  _dropPosition: 'on' | 'before' | 'after',
): number | null | undefined {
  if (!node) return undefined;
  if (node.kind === 'file') return node.parentId;
  return folderIdFromKey(node.id);
}

export function canGroupUpload(group: FileGroupSummary): boolean {
  return Boolean(group.personal || group.isOwner || group.canUpload);
}

function transferGroupTier(group: FileGroupSummary): number {
  if (group.personal) return 0;
  if (group.isOwner) return 1;
  if (group.canUpload) return 2;
  return 3;
}

export function sortTransferTargetGroups(
  groups: readonly FileGroupSummary[],
): FileGroupSummary[] {
  return [...groups].sort((a, b) => transferGroupTier(a) - transferGroupTier(b));
}

export function eligibleTransferGroups(
  groups: readonly FileGroupSummary[],
  _options?: { mode: 'copy' | 'move'; hasFolders: boolean },
): FileGroupSummary[] {
  return sortTransferTargetGroups(groups).filter(canGroupUpload);
}

export function canDropKeysOnGroup(
  targetGroup: FileGroupSummary,
  _keys: readonly string[],
  activeGroupId: number | null,
  activeIsOwner: boolean,
): boolean {
  if (targetGroup.id === activeGroupId) {
    return activeIsOwner;
  }
  return canGroupUpload(targetGroup);
}

export function canDropKeysOnFolder(
  targetGroup: FileGroupSummary,
  targetFolderId: number,
  keys: readonly string[],
  activeGroupId: number | null,
  activeIsOwner: boolean,
  activeFolders: readonly FileGroupFolderItem[],
): boolean {
  if (!canDropKeysOnGroup(targetGroup, keys, activeGroupId, activeIsOwner)) {
    return false;
  }
  if (targetGroup.id !== activeGroupId) {
    return true;
  }
  for (const key of keys) {
    const draggedFolderId = folderIdFromKey(key);
    if (draggedFolderId == null) continue;
    if (collectDescendantFolderIds(activeFolders, draggedFolderId).has(targetFolderId)) {
      return false;
    }
  }
  return true;
}

export function prepareTransferIds({
  mode,
  keys,
  sameGroup,
  targetFolderId,
  folders,
  files,
}: {
  mode: 'copy' | 'move';
  keys: readonly string[];
  sameGroup: boolean;
  targetFolderId: number | null;
  folders: readonly FileGroupFolderItem[];
  files: readonly FileGroupFileItem[];
}): { folderIds: number[]; fileIds: number[] } {
  const rawFolderIds = [...new Set(
    keys
      .map(folderIdFromKey)
      .filter((id): id is number => typeof id === 'number'),
  )];
  const rawFileIds = [...new Set(
    keys
      .map(fileIdFromKey)
      .filter((id): id is number => typeof id === 'number'),
  )];

  const folderById = new Map(folders.map((folder) => [folder.id, folder]));
  const rawFolderSet = new Set(rawFolderIds);
  let topFolders = rawFolderIds.filter((id) => {
    const seen = new Set<number>([id]);
    let parentId = folderById.get(id)?.parentId ?? null;
    while (parentId !== null && !seen.has(parentId)) {
      if (rawFolderSet.has(parentId)) return false;
      seen.add(parentId);
      parentId = folderById.get(parentId)?.parentId ?? null;
    }
    return true;
  });

  const subtreeFolderIds = new Set<number>();
  for (const id of topFolders) {
    for (const descendantId of collectDescendantFolderIds(folders, id)) {
      subtreeFolderIds.add(descendantId);
    }
  }

  const fileById = new Map(files.map((file) => [file.id, file]));
  let topFiles = rawFileIds.filter((id) => {
    const file = fileById.get(id);
    return !file || file.folderId === null || !subtreeFolderIds.has(file.folderId);
  });

  if (mode === 'move' && sameGroup) {
    topFolders = topFolders.filter((id) => {
      if (
        targetFolderId !== null &&
        collectDescendantFolderIds(folders, id).has(targetFolderId)
      ) {
        return false;
      }
      const current = folderById.get(id);
      return !current || (current.parentId ?? null) !== targetFolderId;
    });
    topFiles = topFiles.filter((id) => {
      const current = fileById.get(id);
      return !current || (current.folderId ?? null) !== targetFolderId;
    });
  }

  return { folderIds: topFolders, fileIds: topFiles };
}

/** Предлагает свободное имя папки («Новая папка», «Новая папка (2)», ...). */
export function suggestNewFolderName(
  folders?: readonly FileGroupFolderItem[] | null,
  parentId: number | null = null,
): string {
  const baseName = 'Новая папка';
  if (!folders || folders.length === 0) return baseName;

  const siblingNames = new Set(
    folders
      .filter((folder) => (folder.parentId ?? null) === parentId)
      .map((folder) => folder.name.trim().toLowerCase()),
  );

  if (!siblingNames.has(baseName.toLowerCase())) {
    return baseName;
  }

  let index = 2;
  while (siblingNames.has(`${baseName} (${index})`.toLowerCase())) {
    index += 1;
  }
  return `${baseName} (${index})`;
}

/** Параметры диалога создания папки с автоподстановкой имени по умолчанию. */
export function buildNewFolderPromptOptions(
  folders?: readonly FileGroupFolderItem[] | null,
  parentId: number | null = null,
): PromptOptions {
  const defaultName = suggestNewFolderName(folders, parentId);
  return {
    title: 'Новая папка',
    label: 'Название папки',
    defaultValue: defaultName,
    fallbackValue: defaultName,
    selectOnOpen: true,
    placeholder: 'Например, «Договоры»',
    required: true,
    confirmLabel: 'Создать',
  };
}


