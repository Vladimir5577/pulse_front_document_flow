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
  Plus,
  SquareCheck,
  Text,
  TrashBin,
} from '@gravity-ui/icons';

import {
  copyTextToClipboard,
  type DocumentContextMenuAction,
} from '@/features/DocumentsFlow/DocumentsFlowRowPrototype';

import type {
  FileGroupCreatableFormat,
  FileGroupFileItem,
  FileGroupFolderItem,
  FileGroupSummary,
} from './api';
import { DiagramIcon } from './DiagramIcon';
import {
  isEditableFile,
  isImageFile,
  isPreviewableOfficeFile,
} from './fileGroupUtils';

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
  if (typeof window === 'undefined') return path;
  return `${window.location.origin}${path}`;
}

function openInNewTab(path: string) {
  window.open(path, '_blank', 'noopener,noreferrer');
}

export function buildFileContextMenuActions(params: {
  group: { id: number; personal?: boolean };
  file: FileGroupFileItem;
  owner: boolean;
  personal: boolean;
  personalGroupAvailable: boolean;
  canCopyFiles: boolean;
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
}): DocumentContextMenuAction[] {
  const {
    group,
    file,
    owner,
    personal,
    personalGroupAvailable,
    canCopyFiles,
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
  const canPreviewOffice = isPreviewableOfficeFile(file.name);
  const canRename = owner || file.canRename === true;
  const primaryIsEdit = editable && file.canWrite;
  const folderQuery = file.folderId != null ? `?folder=${file.folderId}` : '';
  const editorUrl = `/file-groups/${group.id}/files/${file.id}/edit${folderQuery}`;
  const fileUrl = fileGroupFileLinkUrl(group, file);

  const actions: DocumentContextMenuAction[] = [];

  if (canPreviewOffice) {
    actions.push({
      id: 'preview',
      label: 'Просмотреть',
      description: 'Быстрый просмотр',
      icon: Eye,
      section: 'primary',
      onSelect: onPreview,
    });
  }

  if (editable) {
    actions.push(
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
      onSelect: onOpen,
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

  if (canCopyFiles && onCopy) {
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

  actions.push(
    {
      id: 'copy-link',
      label: 'Копировать ссылку',
      icon: Link,
      section: 'secondary',
      onSelect: () => {
        void copyTextToClipboard(absoluteUrl(fileUrl), 'Ссылка на файл скопирована');
      },
    },
    {
      id: 'copy-name',
      label: 'Копировать название',
      icon: Copy,
      section: 'secondary',
      onSelect: () => {
        void copyTextToClipboard(file.name, 'Название файла скопировано');
      },
    },
  );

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
  canCopyFolders: boolean;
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
}): DocumentContextMenuAction[] {
  const {
    group,
    folder,
    owner,
    personal,
    personalGroupAvailable,
    canCopyFolders,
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

  const actions: DocumentContextMenuAction[] = [
    {
      id: 'open',
      label: 'Открыть',
      icon: FolderOpen,
      section: 'primary',
      onSelect: onOpen,
    },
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

  if (canCopyFolders && onCopy) {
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

  actions.push(
    {
      id: 'copy-link',
      label: 'Копировать ссылку',
      icon: Link,
      section: 'secondary',
      onSelect: () => {
        void copyTextToClipboard(absoluteUrl(folderUrl), 'Ссылка на папку скопирована');
      },
    },
    {
      id: 'copy-name',
      label: 'Копировать название',
      icon: Copy,
      section: 'secondary',
      onSelect: () => {
        void copyTextToClipboard(folder.name, 'Название папки скопировано');
      },
    },
  );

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
  canCopySelection: boolean;
  isTransferring: boolean;
  onCopy: () => void;
  onMove: () => void;
  onClearSelection: () => void;
  onDelete: () => void;
}): DocumentContextMenuAction[] {
  const {
    owner,
    canCopySelection,
    isTransferring,
    onCopy,
    onMove,
    onClearSelection,
    onDelete,
  } = params;

  const actions: DocumentContextMenuAction[] = [];

  if (canCopySelection) {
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
}): DocumentContextMenuAction[] {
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
  const actions: DocumentContextMenuAction[] = [];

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
    actions.push(
      {
        id: 'create-docx',
        label: 'Документ Word (.docx)',
        icon: FileLetterW,
        section: 'domain',
        disabled: createDisabled,
        onSelect: () => onCreateFile('docx'),
      },
      {
        id: 'create-xlsx',
        label: 'Таблица Excel (.xlsx)',
        icon: FileLetterX,
        section: 'domain',
        disabled: createDisabled,
        onSelect: () => onCreateFile('xlsx'),
      },
      {
        id: 'create-pptx',
        label: 'Презентация PowerPoint (.pptx)',
        icon: FileLetterP,
        section: 'domain',
        disabled: createDisabled,
        onSelect: () => onCreateFile('pptx'),
      },
      {
        id: 'create-excalidraw',
        label: 'Схема (.excalidraw)',
        icon: DiagramIcon,
        section: 'domain',
        disabled: createDisabled,
        onSelect: () => onCreateFile('excalidraw'),
      },
      {
        id: 'create-pdf',
        label: 'Документ PDF (.pdf)',
        icon: FileText,
        section: 'domain',
        disabled: createDisabled,
        onSelect: () => onCreateFile('pdf'),
      },
    );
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

  actions.push({
    id: 'copy-current-link',
    label: panelFolderId != null ? 'Копировать ссылку на папку' : 'Копировать ссылку на каталог',
    icon: Link,
    section: 'secondary',
    onSelect: () => {
      void copyTextToClipboard(
        absoluteUrl(currentUrl),
        panelFolderId != null ? 'Ссылка на папку скопирована' : 'Ссылка на каталог скопирована',
      );
    },
  });

  return actions;
}

export function buildSidebarGroupContextMenuActions(params: {
  group: FileGroupSummary;
  showChevron: boolean;
  isExpanded: boolean;
  onOpen: () => void;
  onToggleExpand: () => void;
  onCreateFolder: () => void;
  onRename: () => void;
  onMembers: () => void;
  onDelete: () => void;
  onLeave: () => void;
}): DocumentContextMenuAction[] {
  const {
    group,
    showChevron,
    isExpanded,
    onOpen,
    onToggleExpand,
    onCreateFolder,
    onRename,
    onMembers,
    onDelete,
    onLeave,
  } = params;

  const path = fileGroupBasePath(group);
  const actions: DocumentContextMenuAction[] = [
    {
      id: 'open-group',
      label: 'Открыть',
      icon: FolderOpen,
      section: 'primary',
      onSelect: onOpen,
    },
    {
      id: 'open-group-tab',
      label: 'Открыть в новой вкладке',
      icon: ArrowUpRightFromSquare,
      section: 'primary',
      onSelect: () => openInNewTab(path),
    },
  ];

  if (showChevron) {
    actions.push({
      id: 'toggle-expand',
      label: isExpanded ? 'Свернуть папки' : 'Раскрыть папки',
      icon: ChevronRight,
      section: 'primary',
      onSelect: onToggleExpand,
    });
  }

  if (group.personal || group.isOwner) {
    actions.push({
      id: 'create-folder',
      label: 'Новая папка',
      icon: FolderPlus,
      section: 'domain',
      onSelect: onCreateFolder,
    });
  }

  if (!group.personal && group.isOwner) {
    actions.push(
      {
        id: 'rename',
        label: 'Переименовать',
        icon: Pencil,
        section: 'domain',
        onSelect: onRename,
      },
      {
        id: 'members',
        label: 'Участники',
        icon: Persons,
        section: 'domain',
        onSelect: onMembers,
      },
    );
  }

  actions.push(
    {
      id: 'copy-link',
      label: 'Копировать ссылку',
      icon: Link,
      section: 'secondary',
      onSelect: () => {
        void copyTextToClipboard(absoluteUrl(path), 'Ссылка на каталог скопирована');
      },
    },
    {
      id: 'copy-name',
      label: 'Копировать название',
      icon: Copy,
      section: 'secondary',
      onSelect: () => {
        void copyTextToClipboard(group.name, 'Название каталога скопировано');
      },
    },
  );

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
  name: string;
  hasChildren: boolean;
  isExpanded: boolean;
  onOpen: () => void;
  onToggleExpand: () => void;
  onCreateSubfolder: () => void;
  onRename: () => void;
  onDelete: () => void;
}): DocumentContextMenuAction[] {
  const {
    group,
    folderId,
    name,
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

  const actions: DocumentContextMenuAction[] = [
    {
      id: 'open-folder',
      label: 'Открыть',
      icon: FolderOpen,
      section: 'primary',
      onSelect: onOpen,
    },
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
      {
        id: 'rename',
        label: 'Переименовать',
        icon: Pencil,
        section: 'domain',
        onSelect: onRename,
      },
    );
  }

  actions.push(
    {
      id: 'copy-link',
      label: 'Копировать ссылку',
      icon: Link,
      section: 'secondary',
      onSelect: () => {
        void copyTextToClipboard(absoluteUrl(folderUrl), 'Ссылка на папку скопирована');
      },
    },
    {
      id: 'copy-name',
      label: 'Копировать название',
      icon: Copy,
      section: 'secondary',
      onSelect: () => {
        void copyTextToClipboard(name, 'Название папки скопировано');
      },
    },
  );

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

export function buildSidebarEmptyContextMenuActions(params: {
  onCreateGroup: () => void;
}): DocumentContextMenuAction[] {
  return [
    {
      id: 'create-group',
      label: 'Создать общий каталог',
      icon: Plus,
      section: 'primary',
      onSelect: params.onCreateGroup,
    },
  ];
}
