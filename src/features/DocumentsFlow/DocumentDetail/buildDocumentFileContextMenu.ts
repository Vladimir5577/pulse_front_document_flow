import {
  ArrowDownToLine,
  ArrowUpRightFromSquare,
  Copy,
  Eye,
  FileArrowRight,
  FolderPlus,
  Pencil,
  SealCheck,
  Text,
  TrashBin,
} from '@gravity-ui/icons';

import {
  copyTextToClipboard,
  type ContextMenuAnchorRect,
  type DocumentContextMenuAction,
} from '@/features/DocumentsFlow/DocumentsFlowRowPrototype';

function openInNewTab(path: string) {
  window.open(path, '_blank', 'noopener,noreferrer');
}

export function readTriggerAnchorRect(target: Element): ContextMenuAnchorRect {
  const rect = (target.closest('button') ?? target).getBoundingClientRect();
  return {
    left: rect.left,
    right: rect.right,
    top: rect.top,
    bottom: rect.bottom,
  };
}

export type BuildDocumentFileContextMenuParams = {
  filename: string;
  canPreview?: boolean;
  canOpenEditor?: boolean;
  editorUrl?: string | null;
  canRename?: boolean;
  canSignPdf?: boolean;
  canConvertToPdf?: boolean;
  canDelete?: boolean;
  disabled?: boolean;
  onPreview?: () => void;
  onEdit?: () => void;
  onDownload: () => void;
  onSaveToPersonal?: () => void;
  onSignPdf?: () => void;
  onConvertToPdf?: () => void;
  onRename?: () => void;
  onDelete?: () => void;
};

export function buildDocumentFileContextMenuActions({
  filename,
  canPreview = false,
  canOpenEditor = false,
  editorUrl,
  canRename = false,
  canSignPdf = false,
  canConvertToPdf = false,
  canDelete = false,
  disabled = false,
  onPreview,
  onEdit,
  onDownload,
  onSaveToPersonal,
  onSignPdf,
  onConvertToPdf,
  onRename,
  onDelete,
}: BuildDocumentFileContextMenuParams): DocumentContextMenuAction[] {
  const actions: DocumentContextMenuAction[] = [];

  if (canPreview && onPreview) {
    actions.push({
      id: 'preview',
      label: 'Просмотреть',
      icon: Eye,
      section: 'primary',
      disabled,
      onSelect: onPreview,
    });
  }

  if (canOpenEditor && onEdit) {
    actions.push({
      id: 'edit',
      label: 'Редактировать',
      icon: Pencil,
      section: 'primary',
      disabled,
      onSelect: onEdit,
    });

    if (editorUrl) {
      actions.push({
        id: 'open-new-tab',
        label: 'Открыть в новой вкладке',
        icon: ArrowUpRightFromSquare,
        section: 'primary',
        disabled,
        onSelect: () => openInNewTab(editorUrl),
      });
    }
  }

  actions.push({
    id: 'download',
    label: 'Скачать',
    icon: ArrowDownToLine,
    section: 'primary',
    disabled,
    onSelect: onDownload,
  });

  if (canSignPdf && onSignPdf) {
    actions.push({
      id: 'sign',
      label: 'Подписать и скачать с подписями',
      icon: SealCheck,
      section: 'domain',
      disabled,
      onSelect: onSignPdf,
    });
  }

  if (canConvertToPdf && onConvertToPdf) {
    actions.push({
      id: 'pdf',
      label: 'Конвертировать для подписи в PDF',
      icon: FileArrowRight,
      section: 'domain',
      disabled,
      onSelect: onConvertToPdf,
    });
  }

  if (onSaveToPersonal) {
    actions.push({
      id: 'save-personal',
      label: 'Сохранить в Мои файлы',
      icon: FolderPlus,
      section: 'domain',
      disabled,
      onSelect: onSaveToPersonal,
    });
  }

  if (canRename && onRename) {
    actions.push({
      id: 'rename',
      label: 'Переименовать',
      icon: Text,
      section: 'domain',
      disabled,
      onSelect: onRename,
    });
  }

  actions.push({
    id: 'copy-name',
    label: 'Копировать название',
    icon: Copy,
    section: 'secondary',
    onSelect: () => {
      void copyTextToClipboard(filename, 'Название файла скопировано');
    },
  });

  if (canDelete && onDelete) {
    actions.push({
      id: 'delete',
      label: 'Удалить файл',
      icon: TrashBin,
      variant: 'danger',
      section: 'danger',
      disabled,
      onSelect: onDelete,
    });
  }

  return actions;
}
