import {
  ArrowDownToLine,
  ArrowRotateRight,
  ArrowUp,
  ArrowUpRightFromSquare,
  ChevronRight,
  CloudArrowUpIn,
  Copy,
  Eye,
  FileLetterP,
  FileLetterW,
  FileLetterX,
  FileText,
  FolderArrowRight,
  FolderOpen,
  FolderPlus,
  Link,
  Lock,
  Pencil,
  Persons,
  PersonXmark,
  Picture,
  Play,
  SquareCheck,
  Text,
  TrashBin,
} from '@gravity-ui/icons';
import type { ComponentType } from 'react';

import type { ContextMenuAction, ContextMenuAnchorRect } from '@/components/ContextMenu';
import { DiagramIcon } from '@/components/Icons/DiagramIcon';
import { copyTextToClipboard } from '@/lib/clipboard';
import type {
  FileGroupCreatableFormat,
  FileGroupFileItem,
  FileGroupFolderItem,
  FileGroupSummary,
} from '@/types/features/fileGroups';

import {
  isAudioFile,
  isEditableFile,
  isImageFile,
  isPreviewableOfficeFile,
} from './fileGroupUtils';

export const CREATABLE_FILE_SPECS: readonly {
  format: FileGroupCreatableFormat;
  label: string;
  icon: ComponentType<{ className?: string }>;
  iconClass: string;
}[] = [
  { format: 'excalidraw', label: 'Схема (.excalidraw)', icon: DiagramIcon, iconClass: 'text-[color:var(--analytics-series-violet)]' },
  { format: 'docx', label: 'Документ Word (.docx)', icon: FileLetterW, iconClass: 'text-accent' },
  { format: 'xlsx', label: 'Таблица Excel (.xlsx)', icon: FileLetterX, iconClass: 'text-success' },
  { format: 'pptx', label: 'Презентация PowerPoint (.pptx)', icon: FileLetterP, iconClass: 'text-warning' },
  { format: 'pdf', label: 'Документ PDF (.pdf)', icon: FileText, iconClass: 'text-danger' },
];

export function readAnchorRect(target: Element): ContextMenuAnchorRect {
  const { left, right, top, bottom } = target.getBoundingClientRect();
  return { left, right, top, bottom };
}

export function fileGroupBasePath(group: { id: number; personal?: boolean }): string {
  return group.personal ? '/file-groups' : `/file-groups/${group.id}`;
}

export function fileGroupFolderUrl(
  group: { id: number; personal?: boolean },
  folderId: number | null,
): string {
  const base = fileGroupBasePath(group);
  return folderId != null ? `${base}?folder=${folderId}` : base;
}

export function fileGroupFileLinkUrl(
  group: { id: number; personal?: boolean },
  file: Pick<FileGroupFileItem, 'id' | 'folderId'>,
): string {
  const base = fileGroupBasePath(group);
  const params = new URLSearchParams();
  if (file.folderId != null) params.set('folder', String(file.folderId));
  params.set('file', String(file.id));
  return `${base}?${params.toString()}`;
}

function absoluteUrl(path: string): string {
  return typeof window === 'undefined' ? path : `${window.location.origin}${path}`;
}

function openInNewTab(path: string) {
  window.open(path, '_blank', 'noopener,noreferrer');
}

function copyLinkAction(path: string, toastMessage: string, label = 'Копировать ссылку', id = 'copy-link'): ContextMenuAction {
  return {
    id,
    label,
    icon: Link,
    section: 'secondary',
    onSelect: () => {
      void copyTextToClipboard(absoluteUrl(path), toastMessage);
    },
  };
}

export function buildFileContextMenuActions(params: {
  group: { id: number; personal?: boolean };
  file: FileGroupFileItem;
  owner: boolean;
  personal: boolean;
  personalGroupAvailable: boolean;
  canCopy: boolean;
  canPick: boolean;
  isPicked: boolean;
  isTransferring: boolean;
  onPreview: () => void;
  onOpen: () => void;
  onDownload: () => void;
  onToPersonal?: () => void;
  onCopy?: () => void;
  onMove?: () => void;
  onRename: () => void;
  onWriters: () => void;
  onTogglePick: () => void;
  onDelete: () => void;
}): ContextMenuAction[] {
  const {
    group,
    file,
    owner,
    personal,
    personalGroupAvailable,
    canCopy,
    canPick,
    isPicked,
    isTransferring,
    onPreview,
    onOpen,
    onDownload,
    onToPersonal,
    onCopy,
    onMove,
    onRename,
    onWriters,
    onTogglePick,
    onDelete,
  } = params;

  const editable = isEditableFile(file.name);
  const image = isImageFile(file.name);
  const audio = isAudioFile(file.name);
  const canPreviewOffice = isPreviewableOfficeFile(file.name);
  const canRename = owner || file.canRename === true;
  const primaryIsEdit = editable && file.canWrite;
  const folderQuery = file.folderId != null ? `?folder=${file.folderId}` : '';
  const editorUrl = `/file-groups/${group.id}/files/${file.id}/edit${folderQuery}`;
  const fileUrl = fileGroupFileLinkUrl(group, file);

  const actions: ContextMenuAction[] = [];

  if (editable) {
    actions.push(
      {
        id: 'preview',
        label: 'Просмотреть',
        description: canPreviewOffice ? 'Быстрый просмотр' : undefined,
        icon: Eye,
        section: 'primary',
        onSelect: onPreview,
      },
      {
        id: 'open',
        label: primaryIsEdit ? 'Редактировать' : 'Открыть в редакторе',
        icon: primaryIsEdit ? Pencil : Eye,
        section: 'primary',
        onSelect: onOpen,
      },
      {
        id: 'open-new-tab',
        label: 'Открыть в новой вкладке',
        icon: ArrowUpRightFromSquare,
        section: 'primary',
        onSelect: () => openInNewTab(editorUrl),
      },
    );
  } else if (image) {
    actions.push({
      id: 'preview-image',
      label: 'Просмотреть',
      icon: Picture,
      section: 'primary',
      onSelect: onPreview,
    });
  } else if (audio) {
    actions.push({
      id: 'preview-audio',
      label: 'Слушать',
      icon: Play,
      section: 'primary',
      onSelect: onPreview,
    });
  } else {
    actions.push({
      id: 'preview',
      label: 'Просмотреть',
      icon: Eye,
      section: 'primary',
      onSelect: onPreview,
    });
  }

  actions.push({
    id: 'download',
    label: 'Скачать',
    icon: ArrowDownToLine,
    section: 'primary',
    onSelect: onDownload,
  });

  if (!personal && personalGroupAvailable && onToPersonal) {
    actions.push({
      id: 'to-personal',
      label: 'В «Мои файлы»',
      icon: Lock,
      section: 'domain',
      disabled: isTransferring,
      onSelect: onToPersonal,
    });
  }
  if (canCopy && onCopy) {
    actions.push({
      id: 'copy-to',
      label: 'Копировать в…',
      icon: Copy,
      section: 'domain',
      disabled: isTransferring,
      onSelect: onCopy,
    });
  }
  if (owner && onMove) {
    actions.push({
      id: 'move-to',
      label: 'Переместить в…',
      icon: FolderArrowRight,
      section: 'domain',
      disabled: isTransferring,
      onSelect: onMove,
    });
  }
  if (canRename) {
    actions.push({
      id: 'rename',
      label: 'Переименовать',
      icon: Text,
      section: 'domain',
      disabled: isTransferring,
      onSelect: onRename,
    });
  }
  if (owner && !personal && editable) {
    actions.push({
      id: 'writers',
      label: 'Права записи',
      icon: Persons,
      section: 'domain',
      onSelect: onWriters,
    });
  }
  if (canPick) {
    actions.push({
      id: 'toggle-pick',
      label: isPicked ? 'Снять выбор' : 'Выбрать',
      icon: SquareCheck,
      section: 'domain',
      onSelect: onTogglePick,
    });
  }
  if (!personal) {
    actions.push(copyLinkAction(fileUrl, 'Ссылка на файл скопирована'));
  }
  if (owner) {
    actions.push({
      id: 'delete',
      label: 'Удалить файл',
      icon: TrashBin,
      variant: 'danger',
      section: 'danger',
      disabled: isTransferring,
      onSelect: onDelete,
    });
  }

  return actions;
}

export function buildFolderContextMenuActions(params: {
  group: { id: number; personal?: boolean };
  folder: FileGroupFolderItem;
  owner: boolean;
  personal: boolean;
  personalGroupAvailable: boolean;
  canCopy: boolean;
  canPick: boolean;
  isPicked: boolean;
  isCreating: boolean;
  isTransferring: boolean;
  onOpen: () => void;
  onCreateSubfolder: () => void;
  onToPersonal?: () => void;
  onCopy?: () => void;
  onMove?: () => void;
  onRename: () => void;
  onTogglePick: () => void;
  onDelete: () => void;
}): ContextMenuAction[] {
  const {
    group,
    folder,
    owner,
    personal,
    personalGroupAvailable,
    canCopy,
    canPick,
    isPicked,
    isCreating,
    isTransferring,
    onOpen,
    onCreateSubfolder,
    onToPersonal,
    onCopy,
    onMove,
    onRename,
    onTogglePick,
    onDelete,
  } = params;

  const folderUrl = fileGroupFolderUrl(group, folder.id);
  const actions: ContextMenuAction[] = [
    { id: 'open', label: 'Открыть', icon: FolderOpen, section: 'primary', onSelect: onOpen },
    {
      id: 'open-new-tab',
      label: 'Открыть в новой вкладке',
      icon: ArrowUpRightFromSquare,
      section: 'primary',
      onSelect: () => openInNewTab(folderUrl),
    },
  ];

  if (owner) {
    actions.push({
      id: 'create-subfolder',
      label: 'Создать подпапку',
      icon: FolderPlus,
      section: 'domain',
      disabled: isCreating || isTransferring,
      onSelect: onCreateSubfolder,
    });
  }
  if (!personal && personalGroupAvailable && onToPersonal) {
    actions.push({
      id: 'to-personal',
      label: 'В «Мои файлы»',
      icon: Lock,
      section: 'domain',
      disabled: isTransferring,
      onSelect: onToPersonal,
    });
  }
  if (canCopy && onCopy) {
    actions.push({
      id: 'copy-to',
      label: 'Копировать в…',
      icon: Copy,
      section: 'domain',
      disabled: isTransferring,
      onSelect: onCopy,
    });
  }
  if (owner && onMove) {
    actions.push({
      id: 'move-to',
      label: 'Переместить в…',
      icon: FolderArrowRight,
      section: 'domain',
      disabled: isTransferring,
      onSelect: onMove,
    });
  }
  if (owner) {
    actions.push({
      id: 'rename',
      label: 'Переименовать',
      icon: Pencil,
      section: 'domain',
      disabled: isTransferring,
      onSelect: onRename,
    });
  }
  if (canPick) {
    actions.push({
      id: 'toggle-pick',
      label: isPicked ? 'Снять выбор' : 'Выбрать',
      icon: SquareCheck,
      section: 'domain',
      onSelect: onTogglePick,
    });
  }
  if (!personal) {
    actions.push(copyLinkAction(folderUrl, 'Ссылка на папку скопирована'));
  }
  if (owner) {
    actions.push({
      id: 'delete',
      label: 'Удалить папку',
      icon: TrashBin,
      variant: 'danger',
      section: 'danger',
      disabled: isTransferring,
      onSelect: onDelete,
    });
  }

  return actions;
}

export function buildSelectionContextMenuActions(params: {
  owner: boolean;
  canCopy: boolean;
  isTransferring: boolean;
  onCopy: () => void;
  onMove: () => void;
  onClearSelection: () => void;
  onDelete: () => void;
}): ContextMenuAction[] {
  const { owner, canCopy, isTransferring, onCopy, onMove, onClearSelection, onDelete } = params;
  const actions: ContextMenuAction[] = [];

  if (canCopy) {
    actions.push({
      id: 'copy-selected',
      label: 'Копировать в…',
      icon: Copy,
      section: 'primary',
      disabled: isTransferring,
      onSelect: onCopy,
    });
  }
  if (owner) {
    actions.push({
      id: 'move-selected',
      label: 'Переместить в…',
      icon: FolderArrowRight,
      section: 'primary',
      disabled: isTransferring,
      onSelect: onMove,
    });
  }
  actions.push({
    id: 'clear-selection',
    label: 'Снять выделение',
    icon: SquareCheck,
    section: 'secondary',
    onSelect: onClearSelection,
  });
  if (owner) {
    actions.push({
      id: 'delete-selected',
      label: 'Удалить выбранные',
      icon: TrashBin,
      variant: 'danger',
      section: 'danger',
      disabled: isTransferring,
      onSelect: onDelete,
    });
  }

  return actions;
}

export function buildCanvasContextMenuActions(params: {
  group: { id: number; personal?: boolean };
  panelFolderId: number | null;
  owner: boolean;
  canUpload: boolean;
  canGoUp: boolean;
  canSelectAll: boolean;
  allSelected: boolean;
  isUploading: boolean;
  isCreating: boolean;
  isRefreshing: boolean;
  isTransferring: boolean;
  onUpload: () => void;
  onCreateFolder: () => void;
  onCreateFile: (format: FileGroupCreatableFormat) => void;
  onGoUp: () => void;
  onRefresh: () => void;
  onToggleSelectAll: () => void;
}): ContextMenuAction[] {
  const {
    group,
    panelFolderId,
    owner,
    canUpload,
    canGoUp,
    canSelectAll,
    allSelected,
    isUploading,
    isCreating,
    isRefreshing,
    isTransferring,
    onUpload,
    onCreateFolder,
    onCreateFile,
    onGoUp,
    onRefresh,
    onToggleSelectAll,
  } = params;

  const currentUrl = fileGroupFolderUrl(group, panelFolderId);
  const actions: ContextMenuAction[] = [];

  if (canUpload) {
    actions.push({
      id: 'upload',
      label: 'Загрузить файлы',
      icon: CloudArrowUpIn,
      section: 'primary',
      disabled: isUploading || isTransferring,
      onSelect: onUpload,
    });
  }
  if (owner) {
    actions.push({
      id: 'create-folder',
      label: 'Новая папка',
      icon: FolderPlus,
      section: 'primary',
      disabled: isCreating || isTransferring,
      onSelect: onCreateFolder,
    });
  }
  if (canUpload) {
    const createDisabled = isCreating || isTransferring;
    for (const spec of CREATABLE_FILE_SPECS) {
      actions.push({
        id: `create-${spec.format}`,
        label: spec.label,
        icon: spec.icon,
        section: 'domain',
        disabled: createDisabled,
        onSelect: () => onCreateFile(spec.format),
      });
    }
  }
  if (canGoUp) {
    actions.push({
      id: 'go-up',
      label: 'На уровень выше',
      icon: ArrowUp,
      section: 'secondary',
      onSelect: onGoUp,
    });
  }
  actions.push({
    id: 'refresh',
    label: 'Обновить',
    icon: ArrowRotateRight,
    section: 'secondary',
    disabled: isRefreshing || isTransferring,
    onSelect: onRefresh,
  });
  if (canSelectAll) {
    actions.push({
      id: 'toggle-select-all',
      label: allSelected ? 'Снять выделение' : 'Выбрать всё',
      icon: SquareCheck,
      section: 'secondary',
      onSelect: onToggleSelectAll,
    });
  }
  if (!group.personal) {
    actions.push(
      copyLinkAction(
        currentUrl,
        panelFolderId != null ? 'Ссылка на папку скопирована' : 'Ссылка на каталог скопирована',
        panelFolderId != null ? 'Копировать ссылку на папку' : 'Копировать ссылку на каталог',
        'copy-current-link',
      ),
    );
  }

  return actions;
}

export function buildSidebarGroupContextMenuActions(params: {
  group: Pick<FileGroupSummary, 'id' | 'personal' | 'isOwner'>;
  includeNavigation?: boolean;
  showChevron?: boolean;
  isExpanded?: boolean;
  onOpen?: () => void;
  onToggleExpand?: () => void;
  onCreateFolder?: () => void;
  onRename: () => void;
  onMembers: () => void;
  onDelete: () => void;
  onLeave: () => void;
}): ContextMenuAction[] {
  const {
    group,
    includeNavigation = true,
    showChevron = false,
    isExpanded = false,
    onOpen,
    onToggleExpand,
    onCreateFolder,
    onRename,
    onMembers,
    onDelete,
    onLeave,
  } = params;

  const path = fileGroupBasePath(group);
  const actions: ContextMenuAction[] = [];

  if (includeNavigation) {
    if (onOpen) {
      actions.push(
        { id: 'open-group', label: 'Открыть', icon: FolderOpen, section: 'primary', onSelect: onOpen },
        {
          id: 'open-group-tab',
          label: 'Открыть в новой вкладке',
          icon: ArrowUpRightFromSquare,
          section: 'primary',
          onSelect: () => openInNewTab(path),
        },
      );
    }
    if (showChevron && onToggleExpand) {
      actions.push({
        id: 'toggle-expand',
        label: isExpanded ? 'Свернуть папки' : 'Раскрыть папки',
        icon: ChevronRight,
        section: 'primary',
        onSelect: onToggleExpand,
      });
    }
    if ((group.personal || group.isOwner) && onCreateFolder) {
      actions.push({
        id: 'create-folder',
        label: 'Новая папка',
        icon: FolderPlus,
        section: 'domain',
        onSelect: onCreateFolder,
      });
    }
  }

  if (!group.personal && group.isOwner) {
    actions.push(
      { id: 'rename', label: 'Переименовать', icon: Pencil, section: 'domain', onSelect: onRename },
      { id: 'members', label: 'Участники', icon: Persons, section: 'domain', onSelect: onMembers },
    );
  }
  if (!group.personal) {
    actions.push(copyLinkAction(path, 'Ссылка на каталог скопирована'));
  }
  if (!group.personal && group.isOwner) {
    actions.push({
      id: 'delete',
      label: 'Удалить каталог',
      icon: TrashBin,
      variant: 'danger',
      section: 'danger',
      onSelect: onDelete,
    });
  } else if (!group.personal) {
    actions.push({
      id: 'leave',
      label: 'Покинуть каталог',
      icon: PersonXmark,
      variant: 'danger',
      section: 'danger',
      onSelect: onLeave,
    });
  }

  return actions;
}

export function buildSidebarFolderContextMenuActions(params: {
  group: FileGroupSummary;
  folderId: number;
  hasChildren: boolean;
  isExpanded: boolean;
  onOpen: () => void;
  onToggleExpand: () => void;
  onCreateSubfolder: () => void;
  onRename: () => void;
  onDelete: () => void;
}): ContextMenuAction[] {
  const {
    group,
    folderId,
    hasChildren,
    isExpanded,
    onOpen,
    onToggleExpand,
    onCreateSubfolder,
    onRename,
    onDelete,
  } = params;

  const canManage = Boolean(group.personal || group.isOwner);
  const folderUrl = fileGroupFolderUrl(group, folderId);

  const actions: ContextMenuAction[] = [
    { id: 'open-folder', label: 'Открыть', icon: FolderOpen, section: 'primary', onSelect: onOpen },
    {
      id: 'open-folder-tab',
      label: 'Открыть в новой вкладке',
      icon: ArrowUpRightFromSquare,
      section: 'primary',
      onSelect: () => openInNewTab(folderUrl),
    },
  ];

  if (hasChildren) {
    actions.push({
      id: 'toggle-expand',
      label: isExpanded ? 'Свернуть' : 'Раскрыть',
      icon: ChevronRight,
      section: 'primary',
      onSelect: onToggleExpand,
    });
  }
  if (canManage) {
    actions.push(
      {
        id: 'create-subfolder',
        label: 'Создать подпапку',
        icon: FolderPlus,
        section: 'domain',
        onSelect: onCreateSubfolder,
      },
      { id: 'rename', label: 'Переименовать', icon: Pencil, section: 'domain', onSelect: onRename },
    );
  }
  if (!group.personal) {
    actions.push(copyLinkAction(folderUrl, 'Ссылка на папку скопирована'));
  }
  if (canManage) {
    actions.push({
      id: 'delete',
      label: 'Удалить папку',
      icon: TrashBin,
      variant: 'danger',
      section: 'danger',
      onSelect: onDelete,
    });
  }

  return actions;
}
