'use client';

import {
  ArrowLeft,
  ArrowRight,
  ArrowRotateRight,
  ArrowUp,
  BarsAscendingAlignLeft,
  BarsDescendingAlignLeft,
  ChevronRight,
  CloudArrowUpIn,
  Copy,
  CrownDiamond,
  EllipsisVertical,
  FileLetterW,
  Folder,
  FolderArrowRight,
  FolderOpen,
  FolderPlus,
  House,
  LayoutCells,
  LayoutCellsLarge,
  LayoutHeaderCells,
  LayoutList,
  Lock,
  Pencil,
  Persons,
  Plus,
  SquareCheck,
  TrashBin,
} from '@gravity-ui/icons';
import {
  Button,
  Checkbox,
  Chip,
  Dropdown,
  Label,
  SearchField,
  Separator,
  Skeleton,
  Spinner,
} from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type MouseEvent,
  type MutableRefObject,
} from 'react';

import { AvatarWithNameLetters } from '@/components/AvatarWithNameLetters';
import { ButtonIcon } from '@/components/ButtonIcon';
import {
  ContextMenu,
  type ContextMenuAction,
  type ContextMenuAnchorRect,
} from '@/components/ContextMenu';
import { usePrompt } from '@/components/Dialog';
import {
  DialogFilesPreviewer,
  type FilePreviewKind,
  type PreviewFileItem,
} from '@/components/DialogFilesPreviewer';
import { documentsFlowUrl } from '@/features/DocumentsFlow/documentsFlowApi';
import { cn } from '@/lib/utils';
import type { DocumentOfficeTemplate } from '@/types/features/documentsFlow';
import type {
  FileGroupCreatableFormat,
  FileGroupFileItem,
  FileGroupFolderItem,
  FileGroupSummary,
  FileGroupTransferMode,
} from '@/types/features/fileGroups';

import { fileGroupFileContentUrl } from './api';
import {
  CREATABLE_FILE_SPECS,
  buildCanvasContextMenuActions,
  buildFileContextMenuActions,
  buildFolderContextMenuActions,
  buildSelectionContextMenuActions,
  buildSidebarGroupContextMenuActions,
  readAnchorRect,
} from './buildFileGroupContextMenu';
import { FileGroupContent } from './FileGroupContent';
import { FileGroupMembersDialog } from './FileGroupMembersDialog';
import { FileGroupMoveDialog } from './FileGroupMoveDialog';
import {
  ACCEPTED_EXTENSIONS,
  FILE_CARD_DRAG,
  buildFolderPathMap,
  collectDescendantFolderIds,
  eligibleTransferGroups,
  fileIdFromKey,
  fileKey,
  fileKind,
  filesLabel,
  folderIdFromKey,
  folderKey,
  foldersLabel,
  formatFileGroupSort,
  formatItemsSubject,
  isAudioFile,
  isEditableFile,
  isImageFile,
  isPreviewableOfficeFile,
  readDraggedKeys,
  readFileGroupContentView,
  readFileGroupSort,
  sortFileGroupFiles,
  sortFileGroupFolders,
  writeDraggedKeys,
  type FileGroupContentView,
  type FileGroupSort,
  type FileGroupSortKey,
} from './fileGroupUtils';
import { FileGroupWritersDialog } from './FileGroupWritersDialog';
import {
  CREATE_FILE_PROMPTS,
  TEMPLATE_LABEL,
  type ActiveTransfer,
  type useFileGroupCatalog,
} from './useFileGroupCatalog';

const TEMPLATE_AUTOFILL_STORAGE_KEY = 'documents-flow:template-autofill';

const OFFICE_TEMPLATES = (
  Object.entries(TEMPLATE_LABEL) as [DocumentOfficeTemplate, string][]
).map(([id, label]) => ({ id, label }));

const CONTENT_VIEW_OPTIONS: { id: FileGroupContentView; label: string }[] = [
  { id: 'list', label: 'Список' },
  { id: 'table', label: 'Таблица' },
  { id: 'icons-md', label: 'Средние значки' },
  { id: 'icons-lg', label: 'Крупные значки' },
];

const SORT_OPTIONS: { id: FileGroupSortKey; label: string }[] = [
  { id: 'name', label: 'Имя' },
  { id: 'type', label: 'Тип' },
  { id: 'size', label: 'Размер' },
];

const CONTENT_VIEW_KEY = 'file-groups:content-view';
const CONTENT_SORT_KEY = 'file-groups:content-sort';

function readAutofillPreference(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(TEMPLATE_AUTOFILL_STORAGE_KEY) !== '0';
  } catch {
    return true;
  }
}

function transferSubject(transfer: ActiveTransfer): string {
  if (transfer.names.length <= 1) return transfer.names[0] ?? 'файл';
  return formatItemsSubject(transfer.folderIds.length, transfer.fileIds.length, 'файл');
}

function selectionSubject(keys: readonly string[]): string {
  const folderCount = keys.filter((key) => folderIdFromKey(key) != null).length;
  const fileCount = keys.filter((key) => fileIdFromKey(key) != null).length;
  return formatItemsSubject(folderCount, fileCount, 'элементы');
}

function filePreviewKind(name: string): FilePreviewKind {
  if (isImageFile(name)) return 'image';
  if (isAudioFile(name)) return 'audio';
  if (isPreviewableOfficeFile(name)) {
    const kind = fileKind(name);
    if (kind === 'word') return 'docx';
    if (kind === 'excel') return 'xlsx';
    if (kind === 'slides') return 'pptx';
    return 'pdf';
  }
  return 'unsupported';
}

type BrowserContextTarget =
  | { kind: 'group' }
  | { kind: 'file'; fileId: number }
  | { kind: 'folder'; folderId: number }
  | { kind: 'selection' }
  | { kind: 'canvas' };

type BrowserContextMenuState = {
  target: BrowserContextTarget;
  position?: { x: number; y: number } | null;
  anchorRect?: ContextMenuAnchorRect | null;
};

type FileGroupBrowserProps = {
  catalog: ReturnType<typeof useFileGroupCatalog>;
  groups: readonly FileGroupSummary[];
  groupsLoading?: boolean;
  isLg: boolean;
  draggingKeysRef: MutableRefObject<string[] | null>;
  onBackToSidebar: () => void;
  onFallbackToPersonal: () => void;
};

export function FileGroupBrowser({
  catalog,
  groups,
  groupsLoading = false,
  isLg,
  draggingKeysRef,
  onBackToSidebar,
  onFallbackToPersonal,
}: FileGroupBrowserProps) {
  const router = useRouter();
  const promptDialog = usePrompt();
  const {
    groupId: requestedGroupId,
    detail,
    loading,
    refreshing,
    uploading,
    creating,
    templateAction,
    transferring,
    panelFolderId,
    parentFolderId,
    path,
    canGoBack,
    canGoForward,
    canGoUp,
    selectedFileId,
    templateTargetName,
    refresh,
    navigateFolder,
    goHistory,
    downloadFile,
    uploadFiles,
    handleTransfer,
    handleMove,
    handleCreateFolder,
    handleCreateFile,
    handleCreateFromTemplate,
    handleRenameGroup,
    handleDeleteGroup,
    handleLeaveGroup,
    handleRenameFolder,
    handleDeleteFolder,
    handleRenameFile,
    handleDeleteFile,
    handleDeletePicked,
  } = catalog;

  const groupId = detail?.group.id ?? null;

  const [membersOpen, setMembersOpen] = useState(false);
  const [writersFor, setWritersFor] = useState<FileGroupFileItem | null>(null);
  const [previewFile, setPreviewFile] = useState<FileGroupFileItem | null>(null);
  const [templatePreview, setTemplatePreview] = useState<DocumentOfficeTemplate | null>(null);
  const [autofill, setAutofill] = useState<boolean>(readAutofillPreference);
  const [transferDialog, setTransferDialog] = useState<{
    mode: FileGroupTransferMode;
    keys: string[];
    subjectLabel: string;
    fromMultiSelect: boolean;
  } | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [contentView, setContentView] = useState<FileGroupContentView>('list');
  const [contentSort, setContentSort] = useState<FileGroupSort>({ key: 'name', dir: 'asc' });
  const [multiSelect, setMultiSelect] = useState(false);
  const [pickedKeys, setPickedKeys] = useState<Set<string>>(() => new Set());
  const [dropCrumbKey, setDropCrumbKey] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [contextMenu, setContextMenu] = useState<BrowserContextMenuState | null>(null);

  const fileInputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);

  const closeContextMenu = useCallback(() => setContextMenu(null), []);

  const hasOpenModal =
    membersOpen ||
    writersFor !== null ||
    previewFile !== null ||
    templatePreview !== null ||
    transferDialog !== null;

  useEffect(() => {
    if (hasOpenModal) setContextMenu(null);
  }, [hasOpenModal]);

  useEffect(() => {
    setContentView(readFileGroupContentView(localStorage.getItem(CONTENT_VIEW_KEY)));
    setContentSort(readFileGroupSort(localStorage.getItem(CONTENT_SORT_KEY)));
  }, []);

  useEffect(() => {
    setSearchQuery('');
    setMultiSelect(false);
    setPickedKeys(new Set());
    setContextMenu(null);
    setMembersOpen(false);
    setWritersFor(null);
    setPreviewFile(null);
    setTemplatePreview(null);
    setTransferDialog(null);
    setDropCrumbKey(null);
    setIsDragging(false);
    dragDepth.current = 0;
  }, [requestedGroupId]);

  useEffect(() => {
    const clearDrag = () => {
      dragDepth.current = 0;
      setIsDragging(false);
      setDropCrumbKey(null);
    };
    window.addEventListener('dragend', clearDrag);
    return () => {
      window.removeEventListener('dragend', clearDrag);
    };
  }, []);

  useEffect(() => {
    setPickedKeys(new Set());
    setContextMenu(null);
  }, [panelFolderId]);

  const changeContentView = useCallback((view: FileGroupContentView) => {
    setContentView(view);
    localStorage.setItem(CONTENT_VIEW_KEY, view);
  }, []);

  const chooseSortKey = useCallback((key: FileGroupSortKey) => {
    setContentSort((current) => {
      const next: FileGroupSort = {
        key,
        dir: current.key === key && current.dir === 'asc' ? 'desc' : 'asc',
      };
      localStorage.setItem(CONTENT_SORT_KEY, formatFileGroupSort(next));
      return next;
    });
  }, []);

  const folderStats = useMemo(() => {
    const stats = new Map<number, { folders: number; files: number }>();
    const bump = (parentId: number | null, kind: 'folders' | 'files') => {
      if (parentId === null) return;
      const current = stats.get(parentId) ?? { folders: 0, files: 0 };
      current[kind] += 1;
      stats.set(parentId, current);
    };
    for (const folder of detail?.folders ?? []) bump(folder.parentId, 'folders');
    for (const file of detail?.files ?? []) bump(file.folderId, 'files');
    return stats;
  }, [detail]);

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const isSearching = trimmedQuery.length > 0;

  const folderPaths = useMemo(
    () => (isSearching && detail ? buildFolderPathMap(detail.folders) : undefined),
    [detail, isSearching],
  );

  const visibleFoldersRaw = useMemo(() => {
    if (!detail) return [];
    if (isSearching) {
      return detail.folders.filter((folder) => folder.name.toLowerCase().includes(trimmedQuery));
    }
    return detail.folders.filter((folder) => folder.parentId === panelFolderId);
  }, [detail, isSearching, panelFolderId, trimmedQuery]);

  const visibleFilesRaw = useMemo(() => {
    if (!detail) return [];
    if (isSearching) {
      return detail.files.filter((file) => file.name.toLowerCase().includes(trimmedQuery));
    }
    return detail.files.filter((file) => file.folderId === panelFolderId);
  }, [detail, isSearching, panelFolderId, trimmedQuery]);

  useEffect(() => {
    if (!detail) return;
    const validKeys = new Set<string>([
      ...visibleFoldersRaw.map((folder) => folderKey(folder.id)),
      ...visibleFilesRaw.map((file) => fileKey(file.id)),
    ]);
    setPickedKeys((prev) => {
      if (prev.size === 0) return prev;
      let changed = false;
      const next = new Set<string>();
      for (const key of prev) {
        if (validKeys.has(key)) next.add(key);
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [detail, visibleFilesRaw, visibleFoldersRaw]);

  const sortedFolders = useMemo(
    () =>
      sortFileGroupFolders(visibleFoldersRaw, contentSort, (id) => {
        const stats = folderStats.get(id);
        return (stats?.folders ?? 0) + (stats?.files ?? 0);
      }),
    [contentSort, folderStats, visibleFoldersRaw],
  );

  const sortedFiles = useMemo(
    () => sortFileGroupFiles(visibleFilesRaw, contentSort),
    [contentSort, visibleFilesRaw],
  );

  const personalGroup = useMemo(
    () => groups.find((group) => group.personal) ?? null,
    [groups],
  );

  const canCopy = useMemo(() => eligibleTransferGroups(groups).length > 0, [groups]);

  const effectiveCurrentFolderId = useMemo<number | null | undefined>(() => {
    if (!transferDialog || !detail) return panelFolderId;
    const locations = new Set<number | null>();
    for (const key of transferDialog.keys) {
      const fId = folderIdFromKey(key);
      if (typeof fId === 'number') {
        const folder = detail.folders.find((item) => item.id === fId);
        if (folder) locations.add(folder.parentId ?? null);
        continue;
      }
      const dId = fileIdFromKey(key);
      if (typeof dId === 'number') {
        const file = detail.files.find((item) => item.id === dId);
        if (file) locations.add(file.folderId ?? null);
      }
    }
    return locations.size === 1 ? [...locations][0] : undefined;
  }, [detail, panelFolderId, transferDialog]);

  const togglePicked = useCallback((key: string) => {
    setPickedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const togglePickFromContextMenu = useCallback(
    (key: string) => {
      const next = new Set(pickedKeys);
      if (next.has(key)) {
        next.delete(key);
        setPickedKeys(next);
        if (next.size === 0) setMultiSelect(false);
      } else {
        next.add(key);
        setMultiSelect(true);
        setPickedKeys(next);
      }
    },
    [pickedKeys],
  );

  const allVisibleKeys = useMemo(
    () => [
      ...sortedFolders.map((folder) => folderKey(folder.id)),
      ...sortedFiles.map((file) => fileKey(file.id)),
    ],
    [sortedFiles, sortedFolders],
  );

  const allVisibleSelected = useMemo(
    () => allVisibleKeys.length > 0 && allVisibleKeys.every((key) => pickedKeys.has(key)),
    [allVisibleKeys, pickedKeys],
  );

  const toggleSelectAllVisible = useCallback(() => {
    if (allVisibleSelected) {
      setPickedKeys(new Set());
      setMultiSelect(false);
      return;
    }
    setMultiSelect(true);
    setPickedKeys(new Set(allVisibleKeys));
  }, [allVisibleKeys, allVisibleSelected]);

  const openFile = useCallback(
    (file: FileGroupFileItem) => {
      if (groupId == null) return;
      if (!isEditableFile(file.name)) {
        setPreviewFile(file);
        return;
      }
      const folderQuery = file.folderId != null ? `?folder=${file.folderId}` : '';
      router.push(`/file-groups/${groupId}/files/${file.id}/edit${folderQuery}`);
    },
    [groupId, router],
  );

  const openRenameGroupDialog = useCallback(async () => {
    if (!detail) return;
    const value = await promptDialog({
      title: 'Название каталога',
      label: 'Название',
      defaultValue: detail.group.name,
      required: true,
      confirmLabel: 'Сохранить',
    });
    if (!value) return;
    try {
      await handleRenameGroup(value);
    } catch {
      // apiFetch показывает причину
    }
  }, [detail, handleRenameGroup, promptDialog]);

  const handleFileContextMenu = useCallback(
    (file: FileGroupFileItem, event: MouseEvent<HTMLElement>) => {
      if (hasOpenModal) return;
      event.preventDefault();
      event.stopPropagation();
      const key = fileKey(file.id);
      const target: BrowserContextTarget =
        multiSelect && pickedKeys.size > 1 && pickedKeys.has(key)
          ? { kind: 'selection' }
          : { kind: 'file', fileId: file.id };
      setContextMenu({ target, position: { x: event.clientX, y: event.clientY } });
    },
    [hasOpenModal, multiSelect, pickedKeys],
  );

  const handleFolderContextMenu = useCallback(
    (folder: FileGroupFolderItem, event: MouseEvent<HTMLElement>) => {
      if (hasOpenModal) return;
      event.preventDefault();
      event.stopPropagation();
      const key = folderKey(folder.id);
      const target: BrowserContextTarget =
        multiSelect && pickedKeys.size > 1 && pickedKeys.has(key)
          ? { kind: 'selection' }
          : { kind: 'folder', folderId: folder.id };
      setContextMenu({ target, position: { x: event.clientX, y: event.clientY } });
    },
    [hasOpenModal, multiSelect, pickedKeys],
  );

  const handleFileMenuPress = useCallback(
    (file: FileGroupFileItem, anchorRect: ContextMenuAnchorRect) => {
      if (hasOpenModal) return;
      setContextMenu((prev) =>
        prev?.target.kind === 'file' && prev.target.fileId === file.id && prev.anchorRect
          ? null
          : { target: { kind: 'file', fileId: file.id }, anchorRect },
      );
    },
    [hasOpenModal],
  );

  const handleFolderMenuPress = useCallback(
    (folder: FileGroupFolderItem, anchorRect: ContextMenuAnchorRect) => {
      if (hasOpenModal) return;
      setContextMenu((prev) =>
        prev?.target.kind === 'folder' && prev.target.folderId === folder.id && prev.anchorRect
          ? null
          : { target: { kind: 'folder', folderId: folder.id }, anchorRect },
      );
    },
    [hasOpenModal],
  );

  const handleGroupMenuPress = useCallback(
    (targetEl: Element) => {
      if (hasOpenModal) return;
      const anchorRect = readAnchorRect(targetEl);
      setContextMenu((prev) =>
        prev?.target.kind === 'group' && prev.anchorRect
          ? null
          : { target: { kind: 'group' }, anchorRect },
      );
    },
    [hasOpenModal],
  );

  const handleCanvasContextMenu = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      if (hasOpenModal) return;
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest('input, textarea, [contenteditable="true"]')
      ) {
        return;
      }
      event.preventDefault();
      setContextMenu({
        target: { kind: 'canvas' },
        position: { x: event.clientX, y: event.clientY },
      });
    },
    [hasOpenModal],
  );

  const copyToPersonal = useCallback(
    (key: string) => {
      if (!personalGroup) return undefined;
      return handleTransfer('copy', [key], personalGroup.id, null, personalGroup.name);
    },
    [handleTransfer, personalGroup],
  );

  const contextMenuModel = useMemo<{
    title?: string;
    actions: ContextMenuAction[];
    targetKey: string | null;
  } | null>(() => {
    if (!contextMenu || !detail) return null;

    const group = detail.group;
    const isOwner = group.isOwner;
    const isPersonalGroup = group.personal === true;
    const canUploadInGroup = group.canUpload;
    const hasPersonalGroup = personalGroup !== null && !isPersonalGroup;
    const canPick = isOwner || canCopy;
    const isTransferring = transferring !== null;
    const isFromButton = Boolean(contextMenu.anchorRect);
    const { target } = contextMenu;

    if (target.kind === 'group') {
      return {
        targetKey: null,
        actions: buildSidebarGroupContextMenuActions({
          group,
          includeNavigation: false,
          onRename: () => void openRenameGroupDialog(),
          onMembers: () => setMembersOpen(true),
          onDelete: () => void handleDeleteGroup(),
          onLeave: () => void handleLeaveGroup(),
        }),
      };
    }

    if (target.kind === 'file') {
      const file = detail.files.find((item) => item.id === target.fileId);
      if (!file) return null;
      const key = fileKey(file.id);
      return {
        title: isFromButton ? undefined : file.name,
        targetKey: key,
        actions: buildFileContextMenuActions({
          group,
          file,
          owner: isOwner,
          personal: isPersonalGroup,
          personalGroupAvailable: hasPersonalGroup,
          canCopy,
          canPick,
          isPicked: multiSelect && pickedKeys.has(key),
          isTransferring,
          onPreview: () => setPreviewFile(file),
          onOpen: () => openFile(file),
          onDownload: () => downloadFile(file),
          onToPersonal: personalGroup ? () => void copyToPersonal(key) : undefined,
          onCopy: () =>
            setTransferDialog({
              mode: 'copy',
              keys: [key],
              subjectLabel: `«${file.name}»`,
              fromMultiSelect: false,
            }),
          onMove: () =>
            setTransferDialog({
              mode: 'move',
              keys: [key],
              subjectLabel: `«${file.name}»`,
              fromMultiSelect: false,
            }),
          onRename: () => void handleRenameFile(file),
          onWriters: () => setWritersFor(file),
          onTogglePick: () => togglePickFromContextMenu(key),
          onDelete: () => void handleDeleteFile(file),
        }),
      };
    }

    if (target.kind === 'folder') {
      const folder = detail.folders.find((item) => item.id === target.folderId);
      if (!folder) return null;
      const key = folderKey(folder.id);
      return {
        title: isFromButton ? undefined : folder.name,
        targetKey: key,
        actions: buildFolderContextMenuActions({
          group,
          folder,
          owner: isOwner,
          personal: isPersonalGroup,
          personalGroupAvailable: hasPersonalGroup,
          canCopy,
          canPick,
          isPicked: multiSelect && pickedKeys.has(key),
          isCreating: creating,
          isTransferring,
          onOpen: () => {
            setSearchQuery('');
            navigateFolder(folder.id);
          },
          onCreateSubfolder: () => void handleCreateFolder(folder.id),
          onToPersonal: personalGroup ? () => void copyToPersonal(key) : undefined,
          onCopy: () =>
            setTransferDialog({
              mode: 'copy',
              keys: [key],
              subjectLabel: `папку «${folder.name}»`,
              fromMultiSelect: false,
            }),
          onMove: () =>
            setTransferDialog({
              mode: 'move',
              keys: [key],
              subjectLabel: `папку «${folder.name}»`,
              fromMultiSelect: false,
            }),
          onRename: () => void handleRenameFolder(folder.id, folder.name),
          onTogglePick: () => togglePickFromContextMenu(key),
          onDelete: () => void handleDeleteFolder(folder.id, folder.name),
        }),
      };
    }

    if (target.kind === 'selection') {
      const selectedKeys = [...pickedKeys];
      if (selectedKeys.length === 0) return null;
      const subject = selectionSubject(selectedKeys);
      return {
        title: `Выбрано: ${subject}`,
        targetKey: null,
        actions: buildSelectionContextMenuActions({
          owner: isOwner,
          canCopy,
          isTransferring,
          onCopy: () =>
            setTransferDialog({
              mode: 'copy',
              keys: selectedKeys,
              subjectLabel: subject,
              fromMultiSelect: true,
            }),
          onMove: () =>
            setTransferDialog({
              mode: 'move',
              keys: selectedKeys,
              subjectLabel: subject,
              fromMultiSelect: true,
            }),
          onClearSelection: () => {
            setPickedKeys(new Set());
            setMultiSelect(false);
          },
          onDelete: () => {
            void handleDeletePicked(selectedKeys).then((done) => {
              if (done) {
                setPickedKeys(new Set());
                setMultiSelect(false);
              }
            });
          },
        }),
      };
    }

    const folderTitle = panelFolderId ? (path.at(-1)?.name ?? group.name) : group.name;
    return {
      title: folderTitle,
      targetKey: null,
      actions: buildCanvasContextMenuActions({
        group,
        panelFolderId,
        owner: isOwner,
        canUpload: canUploadInGroup,
        canGoUp,
        canSelectAll: allVisibleKeys.length > 0 && canPick,
        allSelected: allVisibleSelected,
        isUploading: uploading > 0,
        isCreating: creating,
        isRefreshing: refreshing,
        isTransferring,
        onUpload: () => {
          document.getElementById(fileInputId)?.click();
        },
        onCreateFolder: () => void handleCreateFolder(),
        onCreateFile: (format) => void handleCreateFile(format),
        onGoUp: () => navigateFolder(parentFolderId),
        onRefresh: () => void refresh(),
        onToggleSelectAll: toggleSelectAllVisible,
      }),
    };
  }, [
    allVisibleKeys.length,
    allVisibleSelected,
    canCopy,
    canGoUp,
    contextMenu,
    copyToPersonal,
    creating,
    detail,
    downloadFile,
    fileInputId,
    handleCreateFile,
    handleCreateFolder,
    handleDeleteFile,
    handleDeleteFolder,
    handleDeleteGroup,
    handleDeletePicked,
    handleLeaveGroup,
    handleRenameFile,
    handleRenameFolder,
    multiSelect,
    navigateFolder,
    openFile,
    openRenameGroupDialog,
    panelFolderId,
    parentFolderId,
    path,
    personalGroup,
    pickedKeys,
    refresh,
    refreshing,
    togglePickFromContextMenu,
    toggleSelectAllVisible,
    transferring,
    uploading,
  ]);

  const handleAutofillChange = useCallback((next: boolean) => {
    setAutofill(next);
    try {
      window.localStorage.setItem(TEMPLATE_AUTOFILL_STORAGE_KEY, next ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, []);

  const isInternalDrag = (event: DragEvent<HTMLElement>) =>
    event.dataTransfer.types.includes(FILE_CARD_DRAG);

  const canMoveKeysIntoFolder = useCallback(
    (targetFolderId: number | null, keys: readonly string[]): boolean => {
      if (targetFolderId === null) return true;
      const folders = detail?.folders ?? [];
      for (const key of keys) {
        const draggedFolderId = folderIdFromKey(key);
        if (draggedFolderId == null) continue;
        if (collectDescendantFolderIds(folders, draggedFolderId).has(targetFolderId)) {
          return false;
        }
      }
      return true;
    },
    [detail],
  );

  const dropInternalKeys = useCallback(
    (targetFolderId: number | null, event: DragEvent<HTMLElement>) => {
      const resolved = readDraggedKeys(event.dataTransfer, draggingKeysRef.current);
      draggingKeysRef.current = null;
      if (resolved.length > 0) void handleMove(resolved, targetFolderId);
    },
    [draggingKeysRef, handleMove],
  );

  const onDragEnter = (event: DragEvent<HTMLDivElement>) => {
    if (isInternalDrag(event)) {
      if (!detail?.group.isOwner || transferring !== null) return;
      if (!canMoveKeysIntoFolder(panelFolderId, draggingKeysRef.current ?? [])) return;
      event.preventDefault();
      return;
    }
    if (!detail?.group.canUpload || uploading > 0) return;
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    dragDepth.current += 1;
    setIsDragging(true);
  };

  const onDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (dragDepth.current === 0) return;
    event.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setIsDragging(false);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    dragDepth.current = 0;
    setIsDragging(false);

    if (event.dataTransfer.types.includes('Files')) {
      if (!detail?.group.canUpload || uploading > 0) return;
      event.preventDefault();
      void uploadFiles(Array.from(event.dataTransfer.files));
      return;
    }

    if (!detail?.group.isOwner || transferring !== null || !isInternalDrag(event)) return;
    event.preventDefault();
    dropInternalKeys(panelFolderId, event);
  };

  const handleCrumbDragHover = useCallback(
    (
      targetFolderId: number | null,
      crumbKey: string,
      event: DragEvent<HTMLElement>,
      setMoveEffect: boolean,
    ) => {
      if (!detail?.group.isOwner || transferring !== null || !isInternalDrag(event)) return;
      if (!canMoveKeysIntoFolder(targetFolderId, draggingKeysRef.current ?? [])) return;
      event.preventDefault();
      event.stopPropagation();
      if (setMoveEffect) event.dataTransfer.dropEffect = 'move';
      setDropCrumbKey(crumbKey);
    },
    [canMoveKeysIntoFolder, detail?.group.isOwner, draggingKeysRef, transferring],
  );

  const handleCrumbDragLeave = useCallback((crumbKey: string, event: DragEvent<HTMLElement>) => {
    const next = event.relatedTarget;
    if (next instanceof Node && event.currentTarget.contains(next)) return;
    setDropCrumbKey((current) => (current === crumbKey ? null : current));
  }, []);

  const handleCrumbDrop = useCallback(
    (targetFolderId: number | null, event: DragEvent<HTMLElement>) => {
      if (!detail?.group.isOwner || transferring !== null || !isInternalDrag(event)) return;
      event.preventDefault();
      event.stopPropagation();
      setDropCrumbKey(null);
      dropInternalKeys(targetFolderId, event);
    },
    [detail?.group.isOwner, dropInternalKeys, transferring],
  );

  if (
    (loading || groupsLoading) &&
    (!detail || (requestedGroupId != null && detail.group.id !== requestedGroupId))
  ) {
    return (
      <div className="bg-surface flex h-full min-h-0 flex-col">
        <div className="border-separator/50 flex items-center gap-3 border-b px-4 py-3.5 md:px-5">
          <Skeleton className="size-9 shrink-0 rounded-xl" />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Skeleton className="h-5 w-44 max-w-full rounded-lg" />
            <Skeleton className="h-3 w-64 max-w-full rounded-full" />
          </div>
        </div>
        <div className="border-separator/50 flex items-center gap-2 border-b px-4 py-2.5">
          <Skeleton className="h-7 w-48 rounded-lg" />
          <Skeleton className="ms-auto h-7 w-44 rounded-lg" />
        </div>
        <div className="flex flex-col gap-2 p-4">
          {[0, 1, 2, 3].map((item) => (
            <Skeleton key={item} className="h-12 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (!detail || groupId == null) {
    return (
      <div className="bg-surface flex h-full min-h-0 flex-col">
        {!isLg ? (
          <div className="border-separator/50 flex items-center border-b px-3 py-2">
            <Button size="sm" variant="ghost" onPress={onBackToSidebar}>
              <ArrowLeft className="size-4" />
              Разделы
            </Button>
          </div>
        ) : null}
        <div className="flex flex-1 items-center justify-center p-4">
          <EmptyState className="py-10">
            <EmptyState.Header>
              <EmptyState.Media variant="icon">
                <Lock className="size-6" />
              </EmptyState.Media>
              <EmptyState.Title>Каталог недоступен</EmptyState.Title>
              <EmptyState.Description className="max-w-sm text-pretty">
                Его удалили или доступ закрыли. Выберите другой каталог слева или вернитесь в «Мои файлы».
              </EmptyState.Description>
            </EmptyState.Header>
            <EmptyState.Content>
              <Button size="sm" variant="secondary" onPress={onFallbackToPersonal}>
                В «Мои файлы»
              </Button>
            </EmptyState.Content>
          </EmptyState>
        </div>
      </div>
    );
  }

  const owner = detail.group.isOwner;
  const isPersonal = detail.group.personal === true;
  const canUpload = detail.group.canUpload;
  const personalGroupAvailable = personalGroup !== null && !isPersonal;
  const isEmpty = sortedFolders.length === 0 && sortedFiles.length === 0;
  const currentTitle = panelFolderId ? (path.at(-1)?.name ?? detail.group.name) : detail.group.name;
  const hasAnyInCatalog = detail.folders.length > 0 || detail.files.length > 0;
  const pickedArray = [...pickedKeys];

  const panelContentsLabel = isSearching
    ? `Найдено: ${sortedFolders.length + sortedFiles.length}`
    : [
      sortedFolders.length > 0 ? foldersLabel(sortedFolders.length) : '',
      sortedFiles.length > 0 ? filesLabel(sortedFiles.length) : '',
    ]
      .filter(Boolean)
      .join(' · ');

  const clearMultiSelectOnEmpty = (event: { target: EventTarget | null }) => {
    if (!multiSelect) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (
      target.closest(
        'button, a, input, label, [role="checkbox"], [role="row"], [data-slot="item-card"], li, tr',
      )
    ) {
      return;
    }
    setMultiSelect(false);
    setPickedKeys(new Set());
  };

  const startItemDrag = (key: string, event: DragEvent<HTMLElement>) => {
    const keys = multiSelect && pickedKeys.has(key) ? [...pickedKeys] : [key];
    draggingKeysRef.current = keys;
    writeDraggedKeys(event.dataTransfer, keys, owner ? 'copyMove' : 'copy');
  };

  const toPreviewItem = (file: FileGroupFileItem): PreviewFileItem => {
    const kind = filePreviewKind(file.name);
    const url = fileGroupFileContentUrl(groupId, file.id);
    return {
      id: file.id,
      kind,
      filename: file.name,
      url,
      downloadUrl: url,
      actions:
        file.canWrite && isEditableFile(file.name) ? (
          <Button
            size="sm"
            variant="primary"
            onPress={() => {
              const folderQuery = file.folderId != null ? `?folder=${file.folderId}` : '';
              setPreviewFile(null);
              router.push(`/file-groups/${groupId}/files/${file.id}/edit${folderQuery}`);
            }}
          >
            <Pencil className="size-4" />
            Редактировать
          </Button>
        ) : undefined,
      onSaveToPersonal:
        personalGroupAvailable && personalGroup
          ? () => copyToPersonal(fileKey(file.id))
          : undefined,
    };
  };

  let previewEntries: Array<{ file: FileGroupFileItem; item: PreviewFileItem }> = [];
  let activePreviewIndex = -1;
  if (previewFile) {
    previewEntries = sortedFiles.map((file) => ({ file, item: toPreviewItem(file) }));
    activePreviewIndex = previewEntries.findIndex((entry) => entry.file.id === previewFile.id);
    if (activePreviewIndex === -1) {
      previewEntries = [{ file: previewFile, item: toPreviewItem(previewFile) }];
      activePreviewIndex = 0;
    }
  }

  return (
    <div
      className="bg-surface relative flex h-full min-h-0 min-w-0 flex-1 flex-col"
      onDragEnter={onDragEnter}
      onDragLeave={onDragLeave}
      onDragOver={(event) => {
        if (owner && transferring === null && event.dataTransfer.types.includes(FILE_CARD_DRAG)) {
          if (!canMoveKeysIntoFolder(panelFolderId, draggingKeysRef.current ?? [])) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = 'move';
          return;
        }
        if (canUpload && uploading === 0 && event.dataTransfer.types.includes('Files')) {
          event.preventDefault();
        }
      }}
      onDrop={onDrop}
    >
      <input
        id={fileInputId}
        ref={fileInputRef}
        accept={ACCEPTED_EXTENSIONS}
        className="sr-only"
        multiple
        type="file"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = '';
          void uploadFiles(files);
        }}
      />

      {isDragging ? (
        <div className="bg-background/85 border-accent absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed backdrop-blur-sm">
          <CloudArrowUpIn className="text-accent size-8" />
          <p className="text-sm font-medium">Отпустите, чтобы загрузить</p>
          <p className="text-muted text-xs">
            {panelFolderId ? `В папку «${currentTitle}»` : `В «${detail.group.name}»`} · до 100 МБ на файл
          </p>
        </div>
      ) : null}

      {/* Шапка активного пространства */}
      <header className="border-separator/50 flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b px-3 py-3 md:px-4">
        <div
          className={cn(
            'flex min-w-full flex-1 items-center gap-2.5',
            owner ? 'sm:min-w-56' : 'sm:min-w-80',
          )}
        >
          {!isLg ? (
            <ButtonIcon
              className="-ml-1 shrink-0"
              label="К списку разделов"
              size="sm"
              variant="ghost"
              onPress={onBackToSidebar}
            >
              <ArrowLeft className="size-4" />
            </ButtonIcon>
          ) : null}
          <div className="bg-accent/10 text-accent ring-accent/15 grid size-9 shrink-0 place-items-center rounded-xl ring-1">
            {isPersonal ? <Lock className="size-4" /> : <FolderOpen className="size-4" />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-1.5">
              <h1
                className="text-foreground min-w-0 truncate text-base font-semibold tracking-tight sm:text-lg"
                title={detail.group.name}
              >
                {detail.group.name}
              </h1>
              {!isPersonal ? (
                <ButtonIcon
                  data-context-menu-trigger="true"
                  label="Действия с каталогом"
                  size="sm"
                  variant="ghost"
                  onPress={(event) => handleGroupMenuPress(event.target)}
                >
                  <EllipsisVertical className="size-4" />
                </ButtonIcon>
              ) : null}
              {!owner ? (
                <Chip className="hidden shrink-0 sm:inline-flex" color="default" size="sm" variant="soft">
                  Доступ по приглашению
                </Chip>
              ) : null}
            </div>
            <div className="text-muted flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs">
              {isPersonal ? (
                <span>Личный каталог · виден только вам</span>
              ) : owner ? (
                <span className="inline-flex items-center gap-1">
                  <CrownDiamond className="text-accent size-3 shrink-0" />
                  Вы — создатель
                </span>
              ) : (
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <AvatarWithNameLetters className="size-4" name={detail.group.owner.fullName} />
                  <span className="max-w-[18rem] truncate">
                    Владелец: {detail.group.owner.fullName}
                  </span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
          {!isPersonal ? (
            <Button
              aria-label={`Участники: ${detail.members.length}`}
              size="sm"
              variant="secondary"
              onPress={() => setMembersOpen(true)}
            >
              <Persons className="size-4" />
              <span className="hidden sm:inline">Участники</span>
              <Chip color="default" size="sm" variant="soft" className="ms-0.5">
                {detail.members.length}
              </Chip>
            </Button>
          ) : null}
          {canUpload ? (
            <Button
              aria-label="Загрузить файл"
              size="sm"
              variant="primary"
              isDisabled={uploading > 0 || transferring !== null}
              isPending={uploading > 0}
              onPress={() => fileInputRef.current?.click()}
            >
              {({ isPending }) => (
                <>
                  {isPending ? (
                    <Spinner color="current" size="sm" />
                  ) : (
                    <CloudArrowUpIn className="size-4" />
                  )}
                  <span className="hidden sm:inline">Загрузить</span>
                </>
              )}
            </Button>
          ) : null}
          {canUpload ? (
            <Dropdown>
              <Button
                aria-label="Создать из шаблона"
                size="sm"
                variant="secondary"
                isDisabled={creating || transferring !== null}
              >
                <FileLetterW className="size-4 text-blue-600" />
                <span className="hidden sm:inline">Из шаблона</span>
              </Button>
              <Dropdown.Popover placement="bottom end" className="min-w-[230px]">
                <Dropdown.Menu
                  aria-label="Выбрать шаблон документа"
                  onAction={(key) => {
                    const found = OFFICE_TEMPLATES.find((item) => item.id === key);
                    if (found) setTemplatePreview(found.id);
                  }}
                >
                  {OFFICE_TEMPLATES.map((item) => (
                    <Dropdown.Item key={item.id} id={item.id} textValue={item.label}>
                      <FileLetterW className="size-4 shrink-0 text-blue-600" />
                      <Label>{item.label}</Label>
                    </Dropdown.Item>
                  ))}
                </Dropdown.Menu>
              </Dropdown.Popover>
            </Dropdown>
          ) : null}
          {canUpload ? (
            <Dropdown>
              <Button
                aria-label="Создать элемент"
                size="sm"
                variant="secondary"
                isDisabled={creating || transferring !== null}
                isPending={creating}
              >
                {({ isPending }) => (
                  <>
                    {isPending ? (
                      <Spinner color="current" size="sm" />
                    ) : (
                      <Plus className="size-4" />
                    )}
                    <span className="hidden sm:inline">Создать</span>
                  </>
                )}
              </Button>
              <Dropdown.Popover placement="bottom end" className="min-w-[260px]">
                <Dropdown.Menu
                  aria-label="Создать в каталоге"
                  onAction={(key) => {
                    if (key === 'folder') {
                      void handleCreateFolder();
                      return;
                    }
                    const id = String(key);
                    if (Object.hasOwn(CREATE_FILE_PROMPTS, id)) {
                      void handleCreateFile(id as FileGroupCreatableFormat);
                    }
                  }}
                >
                  {owner ? (
                    <Dropdown.Item id="folder" textValue="Папка">
                      <FolderPlus className="text-accent size-4 shrink-0" />
                      <Label>Папка</Label>
                    </Dropdown.Item>
                  ) : null}
                  {owner ? <Separator /> : null}
                  {CREATABLE_FILE_SPECS.map(({ format, label, icon: Icon, iconClass }) => (
                    <Dropdown.Item key={format} id={format} textValue={label}>
                      <Icon className={cn('size-4 shrink-0', iconClass)} />
                      <Label>{label}</Label>
                    </Dropdown.Item>
                  ))}
                </Dropdown.Menu>
              </Dropdown.Popover>
            </Dropdown>
          ) : null}
        </div>
      </header>

      {/* Единая панель навигации, поиска и режима отображения */}
      <div className="border-separator/50 flex shrink-0 flex-wrap items-center gap-2 border-b px-3 py-2 md:px-4">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          <div className="flex shrink-0 items-center gap-0.5">
            <ButtonIcon
              label="Назад"
              size="sm"
              variant="ghost"
              isDisabled={!canGoBack}
              onPress={() => goHistory(-1)}
            >
              <ArrowLeft className="size-4" />
            </ButtonIcon>
            <ButtonIcon
              label="Вперёд"
              size="sm"
              variant="ghost"
              isDisabled={!canGoForward}
              onPress={() => goHistory(1)}
            >
              <ArrowRight className="size-4" />
            </ButtonIcon>
            <ButtonIcon
              label="На уровень выше"
              size="sm"
              variant="ghost"
              isDisabled={!canGoUp}
              onPress={() => navigateFolder(parentFolderId)}
            >
              <ArrowUp className="size-4" />
            </ButtonIcon>
            <ButtonIcon
              label="Обновить"
              size="sm"
              variant="ghost"
              isDisabled={refreshing || transferring !== null}
              isPending={refreshing}
              onPress={() => void refresh()}
            >
              {refreshing ? (
                <Spinner color="current" size="sm" />
              ) : (
                <ArrowRotateRight className="size-4" />
              )}
            </ButtonIcon>
          </div>

          <span aria-hidden className="bg-separator/60 mx-0.5 h-4 w-px shrink-0" />

          <nav
            aria-label="Путь по папкам"
            className="text-muted flex min-w-0 flex-wrap items-center gap-0.5 text-xs"
          >
            <button
              aria-label="Корень каталога"
              className={cn(
                'hover:bg-default/60 hover:text-foreground inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-1.5 transition-colors',
                panelFolderId === null && !isSearching && 'text-foreground font-medium',
                dropCrumbKey === 'root' && 'bg-accent/15 ring-accent ring-2',
              )}
              title="Корень каталога"
              type="button"
              onClick={() => {
                setSearchQuery('');
                navigateFolder(null);
              }}
              onDragEnter={(event) => handleCrumbDragHover(null, 'root', event, false)}
              onDragLeave={(event) => handleCrumbDragLeave('root', event)}
              onDragOver={(event) => handleCrumbDragHover(null, 'root', event, true)}
              onDrop={(event) => handleCrumbDrop(null, event)}
            >
              <House className="size-3.5 shrink-0" />
              {panelFolderId === null ? <span>Все файлы</span> : null}
            </button>
            {path.slice(1).map((node, index, list) => {
              const id = folderIdFromKey(node.id);
              const isLast = index === list.length - 1;
              return (
                <span key={node.id} className="flex min-w-0 items-center gap-0.5">
                  <ChevronRight className="size-3 shrink-0 opacity-60" />
                  {isLast && !isSearching ? (
                    <span
                      className="text-foreground max-w-52 truncate px-1 py-0.5 font-medium"
                      title={node.name}
                    >
                      {node.name}
                    </span>
                  ) : (
                    <button
                      className={cn(
                        'hover:bg-default/60 hover:text-foreground max-w-44 truncate rounded-md px-1.5 py-0.5 font-medium transition-colors',
                        dropCrumbKey === node.id && 'bg-accent/15 ring-accent ring-2',
                      )}
                      title={node.name}
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        navigateFolder(id ?? null);
                      }}
                      onDragEnter={(event) => handleCrumbDragHover(id ?? null, node.id, event, false)}
                      onDragLeave={(event) => handleCrumbDragLeave(node.id, event)}
                      onDragOver={(event) => handleCrumbDragHover(id ?? null, node.id, event, true)}
                      onDrop={(event) => handleCrumbDrop(id ?? null, event)}
                    >
                      {node.name}
                    </button>
                  )}
                </span>
              );
            })}
            {panelContentsLabel ? (
              <span className="text-muted/80 ms-1.5 hidden shrink-0 text-xs sm:inline">
                · {panelContentsLabel}
              </span>
            ) : null}
          </nav>
        </div>

        <div className="flex w-full shrink-0 items-center justify-end gap-1 sm:w-auto">
          {hasAnyInCatalog ? (
            <div className="min-w-0 flex-1 sm:w-48 sm:flex-initial md:w-56">
              <SearchField
                aria-label="Поиск в каталоге"
                value={searchQuery}
                variant="primary"
                onChange={setSearchQuery}
              >
                <SearchField.Group className="w-full">
                  <SearchField.SearchIcon />
                  <SearchField.Input placeholder="Поиск файлов…" />
                  <SearchField.ClearButton />
                </SearchField.Group>
              </SearchField>
            </div>
          ) : null}

          {!isEmpty && (owner || canCopy) ? (
            <ButtonIcon
              label={multiSelect ? 'Выключить выбор нескольких' : 'Выбрать несколько'}
              size="sm"
              variant={multiSelect ? 'secondary' : 'ghost'}
              onPress={() => {
                setMultiSelect((enabled) => {
                  if (enabled) setPickedKeys(new Set());
                  return !enabled;
                });
              }}
            >
              <SquareCheck className="size-4" />
            </ButtonIcon>
          ) : null}

          <Dropdown>
            <ButtonIcon
              label={`Сортировка: ${SORT_OPTIONS.find((item) => item.id === contentSort.key)?.label}, ${contentSort.dir === 'asc' ? 'по возрастанию' : 'по убыванию'}`}
              size="sm"
              variant="ghost"
            >
              {contentSort.dir === 'asc' ? (
                <BarsAscendingAlignLeft className="size-4" />
              ) : (
                <BarsDescendingAlignLeft className="size-4" />
              )}
            </ButtonIcon>
            <Dropdown.Popover placement="bottom end" className="min-w-[180px]">
              <Dropdown.Menu
                aria-label="Сортировка"
                onAction={(key) => chooseSortKey(key as FileGroupSortKey)}
              >
                {SORT_OPTIONS.map((item) => (
                  <Dropdown.Item key={item.id} id={item.id} textValue={item.label}>
                    <Label>
                      {item.label}
                      {contentSort.key === item.id ? (contentSort.dir === 'asc' ? ' ↑' : ' ↓') : ''}
                    </Label>
                  </Dropdown.Item>
                ))}
              </Dropdown.Menu>
            </Dropdown.Popover>
          </Dropdown>

          <Dropdown>
            <ButtonIcon
              label={`Вид: ${CONTENT_VIEW_OPTIONS.find((item) => item.id === contentView)?.label}`}
              size="sm"
              variant="ghost"
            >
              {contentView === 'table' ? (
                <LayoutHeaderCells className="size-4" />
              ) : contentView === 'icons-md' ? (
                <LayoutCells className="size-4" />
              ) : contentView === 'icons-lg' ? (
                <LayoutCellsLarge className="size-4" />
              ) : (
                <LayoutList className="size-4" />
              )}
            </ButtonIcon>
            <Dropdown.Popover placement="bottom end" className="min-w-[200px]">
              <Dropdown.Menu
                aria-label="Вид содержимого"
                onAction={(key) => changeContentView(key as FileGroupContentView)}
              >
                {CONTENT_VIEW_OPTIONS.map((item) => (
                  <Dropdown.Item key={item.id} id={item.id} textValue={item.label}>
                    <Label>
                      {contentView === item.id ? '• ' : ''}
                      {item.label}
                    </Label>
                  </Dropdown.Item>
                ))}
              </Dropdown.Menu>
            </Dropdown.Popover>
          </Dropdown>
        </div>
      </div>

      {/* Контекстная панель пакетных действий при мультивыборе */}
      {multiSelect && pickedKeys.size > 0 ? (
        <div className="border-accent/20 bg-accent/8 flex shrink-0 flex-wrap items-center gap-2 border-b px-3 py-1.5 text-xs md:px-4">
          <span className="text-foreground font-medium">Выбрано: {pickedKeys.size}</span>
          {canCopy ? (
            <Button
              size="sm"
              variant="secondary"
              isDisabled={transferring !== null}
              onPress={() =>
                setTransferDialog({
                  mode: 'copy',
                  keys: pickedArray,
                  subjectLabel: selectionSubject(pickedArray),
                  fromMultiSelect: true,
                })
              }
            >
              <Copy className="size-3.5" />
              Копировать…
            </Button>
          ) : null}
          {owner ? (
            <Button
              size="sm"
              variant="secondary"
              isDisabled={transferring !== null}
              onPress={() =>
                setTransferDialog({
                  mode: 'move',
                  keys: pickedArray,
                  subjectLabel: selectionSubject(pickedArray),
                  fromMultiSelect: true,
                })
              }
            >
              <FolderArrowRight className="size-3.5" />
              Переместить…
            </Button>
          ) : null}
          {owner ? (
            <Button
              size="sm"
              variant="danger-soft"
              isDisabled={transferring !== null}
              onPress={() => {
                void handleDeletePicked(pickedArray).then((done) => {
                  if (done) {
                    setPickedKeys(new Set());
                    setMultiSelect(false);
                  }
                });
              }}
            >
              <TrashBin className="size-3.5" />
              Удалить
            </Button>
          ) : null}
          <Button
            className="ms-auto"
            size="sm"
            variant="ghost"
            onPress={() => {
              setPickedKeys(new Set());
              setMultiSelect(false);
            }}
          >
            Снять выделение
          </Button>
        </div>
      ) : null}

      {/* Содержимое */}
      <div
        className="flex min-h-0 min-w-0 flex-1 flex-col overflow-auto"
        onClick={clearMultiSelectOnEmpty}
        onContextMenu={handleCanvasContextMenu}
      >
        {uploading > 0 ? (
          <div className="border-border bg-surface-secondary/60 mx-3 mt-3 flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 md:mx-4">
            <Spinner color="accent" size="sm" />
            <span className="text-sm">Загружаем файлов: {uploading}</span>
          </div>
        ) : null}
        {transferring ? (
          <div className="border-border bg-surface-secondary/60 mx-3 mt-3 flex min-w-0 shrink-0 items-start gap-2 rounded-xl border px-3 py-2 sm:items-center md:mx-4">
            <Spinner className="mt-0.5 shrink-0 sm:mt-0" color="accent" size="sm" />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-x-1.5">
              <p className="min-w-0 truncate text-sm" title={transferring.names.join(', ')}>
                <span className="text-muted">
                  {transferring.mode === 'copy' ? 'Копируем ' : 'Перемещаем '}
                </span>
                <span className="font-medium">{transferSubject(transferring)}</span>
              </p>
              <p className="text-muted min-w-0 truncate text-xs sm:text-sm" title={transferring.targetName}>
                в <span className="text-foreground font-medium">{transferring.targetName}</span>
              </p>
            </div>
          </div>
        ) : null}

        {isEmpty && isSearching ? (
          <EmptyState className="w-full max-w-none px-3 py-10 sm:px-4">
            <EmptyState.Header>
              <EmptyState.Title>Ничего не найдено</EmptyState.Title>
              <EmptyState.Description>
                По запросу «{searchQuery.trim()}» в этом каталоге ничего нет.
              </EmptyState.Description>
            </EmptyState.Header>
            <EmptyState.Content>
              <Button size="sm" variant="secondary" onPress={() => setSearchQuery('')}>
                Сбросить поиск
              </Button>
            </EmptyState.Content>
          </EmptyState>
        ) : isEmpty ? (
          <EmptyState className="w-full max-w-none px-3 py-10 sm:px-4">
            <EmptyState.Header>
              <EmptyState.Media variant="icon">
                <Folder className="size-6" />
              </EmptyState.Media>
              <EmptyState.Title>
                {panelFolderId ? 'Папка пустая' : isPersonal ? 'В «Моих файлах» пока пусто' : 'В каталоге пока ничего нет'}
              </EmptyState.Title>
              <EmptyState.Description className="max-w-sm text-pretty">
                {owner
                  ? 'Загрузите файл или нажмите «Создать», чтобы добавить папку, схему Excalidraw или документ. Файлы до 100 МБ (схемы .excalidraw — до 10 МБ).'
                  : canUpload
                    ? 'Загрузите файл или создайте схему и документ через «Создать». Свои файлы сможете править сразу, папки создаёт владелец.'
                    : 'Создатель ещё не добавил сюда файлы. Как только появятся — увидите их здесь.'}
              </EmptyState.Description>
            </EmptyState.Header>
            {canUpload ? (
              <EmptyState.Content className="w-full max-w-lg">
                <button
                  className="text-muted hover:border-accent/60 hover:bg-accent/5 hover:text-accent hidden min-h-32 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-6 text-center text-sm transition-colors sm:flex"
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <CloudArrowUpIn className="size-5 shrink-0" />
                  Перетащите файлы сюда или нажмите · до 100 МБ
                </button>
              </EmptyState.Content>
            ) : null}
          </EmptyState>
        ) : (
          <div className="flex min-w-0 flex-col pb-4">
            <FileGroupContent
              view={contentView}
              sort={contentSort}
              folders={sortedFolders}
              files={sortedFiles}
              folderStats={folderStats}
              folderPaths={folderPaths}
              owner={owner}
              personal={isPersonal}
              canCopy={canCopy}
              highlightedFileId={selectedFileId}
              contextTargetKey={contextMenuModel?.targetKey ?? null}
              multiSelect={multiSelect}
              pickedKeys={pickedArray}
              onPick={togglePicked}
              movingFileIds={transferring?.mode === 'move' ? transferring.fileIds : []}
              movingFolderIds={transferring?.mode === 'move' ? transferring.folderIds : []}
              isTransferring={transferring !== null}
              canDropOnFolder={(folderId) =>
                canMoveKeysIntoFolder(folderId, draggingKeysRef.current ?? [])
              }
              onSortKey={chooseSortKey}
              onOpenFolder={(id) => {
                setSearchQuery('');
                navigateFolder(id);
              }}
              onFolderContextMenu={handleFolderContextMenu}
              onFolderMenuPress={handleFolderMenuPress}
              onOpenFile={openFile}
              onFileContextMenu={handleFileContextMenu}
              onFileMenuPress={handleFileMenuPress}
              onPreviewFile={setPreviewFile}
              onDownloadFile={downloadFile}
              onFileDragStart={(file, event) => startItemDrag(fileKey(file.id), event)}
              onFolderDragStart={(folder, event) => startItemDrag(folderKey(folder.id), event)}
              onFileDragEnd={() => {
                requestAnimationFrame(() => {
                  draggingKeysRef.current = null;
                });
              }}
              onDropOnFolder={(folderId, event) => {
                if (transferring !== null) return;
                dropInternalKeys(folderId, event);
              }}
            />
          </div>
        )}
      </div>

      {/* Модалки активного каталога */}
      <FileGroupMembersDialog
        detail={detail}
        folderId={panelFolderId ?? undefined}
        groupId={groupId}
        isOpen={membersOpen}
        onOpenChange={setMembersOpen}
      />

      <FileGroupWritersDialog
        detail={detail}
        file={writersFor}
        folderId={panelFolderId ?? undefined}
        groupId={groupId}
        onOpenChange={(open) => {
          if (!open) setWritersFor(null);
        }}
      />

      <FileGroupMoveDialog
        activeDetail={detail}
        currentFolderId={effectiveCurrentFolderId}
        groups={groups}
        isOpen={transferDialog !== null}
        mode={transferDialog?.mode ?? 'move'}
        movingFolderIds={(transferDialog?.keys ?? [])
          .map(folderIdFromKey)
          .filter((id): id is number => typeof id === 'number')}
        sourceGroupId={groupId}
        subjectLabel={transferDialog?.subjectLabel ?? ''}
        onConfirm={(targetGroupId, targetFolderId, targetGroupName, chosenMode) => {
          if (!transferDialog) return;
          const { keys, fromMultiSelect } = transferDialog;
          void handleTransfer(
            chosenMode,
            keys,
            targetGroupId,
            targetFolderId,
            targetGroupName,
          ).then((ok) => {
            if (ok && fromMultiSelect) {
              setPickedKeys(new Set());
              setMultiSelect(false);
            }
          });
        }}
        onOpenChange={(open) => {
          if (!open) setTransferDialog(null);
        }}
      />

      {previewFile && activePreviewIndex >= 0 ? (
        <DialogFilesPreviewer
          activeIndex={activePreviewIndex}
          files={previewEntries.map((entry) => entry.item)}
          isOpen
          onActiveIndexChange={(nextIndex) => {
            const nextFile = previewEntries[nextIndex]?.file;
            if (nextFile) setPreviewFile(nextFile);
          }}
          onOpenChange={(open) => {
            if (!open) setPreviewFile(null);
          }}
        />
      ) : null}

      {templatePreview ? (
        <DialogFilesPreviewer
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <label className="mr-1 flex cursor-pointer items-center gap-2 text-sm select-none">
                <Checkbox
                  aria-label="Заполнить личными данными"
                  isDisabled={creating}
                  isSelected={autofill}
                  onChange={handleAutofillChange}
                >
                  <Checkbox.Content>
                    <Checkbox.Control>
                      <Checkbox.Indicator />
                    </Checkbox.Control>
                  </Checkbox.Content>
                </Checkbox>
                <span>Заполнить личными данными</span>
              </label>
              <Button
                isDisabled={creating}
                isPending={templateAction === 'edit'}
                size="sm"
                variant="primary"
                onPress={() =>
                  void handleCreateFromTemplate(templatePreview, autofill, true, () =>
                    setTemplatePreview(null),
                  )
                }
              >
                {({ isPending }) => (
                  <>
                    {isPending ? <Spinner color="current" size="sm" /> : <Pencil className="size-4" />}
                    Редактировать
                  </>
                )}
              </Button>
              <Button
                className="max-w-56"
                isDisabled={creating}
                isPending={templateAction === 'save'}
                size="sm"
                variant="outline"
                onPress={() =>
                  void handleCreateFromTemplate(templatePreview, autofill, false, () =>
                    setTemplatePreview(null),
                  )
                }
              >
                {({ isPending }) => (
                  <>
                    {isPending ? (
                      <Spinner className="shrink-0" color="current" size="sm" />
                    ) : (
                      <FolderPlus className="size-4 shrink-0" />
                    )}
                    <span
                      className="min-w-0 truncate"
                      title={templateTargetName ? `В «${templateTargetName}»` : 'В каталог'}
                    >
                      {templateTargetName ? `В «${templateTargetName}»` : 'В каталог'}
                    </span>
                  </>
                )}
              </Button>
            </div>
          }
          filename={`${TEMPLATE_LABEL[templatePreview]}.docx`}
          isOpen
          kind="docx"
          url={documentsFlowUrl(`/office-templates/${templatePreview}?autofill=${autofill ? '1' : '0'}`)}
          onOpenChange={(open) => {
            if (!open) setTemplatePreview(null);
          }}
        />
      ) : null}

      <ContextMenu
        actions={contextMenuModel?.actions ?? []}
        anchorRect={contextMenu?.anchorRect ?? null}
        isOpen={contextMenu !== null && contextMenuModel !== null}
        position={contextMenu?.position ?? null}
        title={contextMenuModel?.title}
        onClose={closeContextMenu}
      />
    </div>
  );
}
