'use client';

import { ArrowDownToLine, EllipsisVertical, Pencil } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, type MouseEvent } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { DialogDocxPreview } from '@/components/DialogDocxPreview';
import { DialogImagePreview } from '@/components/DialogImagePreview';
import { DialogPdfPreview } from '@/components/DialogPdfPreview';
import { DialogPptxPreview } from '@/components/DialogPptxPreview';
import { DialogXlsxPreview } from '@/components/DialogXlsxPreview';
import {
  documentCommentFileDownloadPath,
  documentCommentFileEditPath,
  downloadDocumentCommentFile,
} from '@/features/DocumentsFlow/documentCommentUtils';
import {
  DocumentRowContextMenu,
  type ContextMenuAnchorRect,
} from '@/features/DocumentsFlow/DocumentsFlowRowPrototype';
import { saveUrlToPersonalFileGroup } from '@/features/FileGroups/api';
import { cn, formatFileSize } from '@/lib/utils';
import type { DocumentCommentFileDto } from '@/types/features/documentsFlow';

import {
  buildDocumentFileContextMenuActions,
  readTriggerAnchorRect,
} from './buildDocumentFileContextMenu';
import {
  canPreviewDocumentFile,
  getExtensionBadgeClass,
  getFileExtension,
  isDocumentDocxFile,
  isDocumentImageFile,
  isDocumentPdfFile,
  isDocumentPptxFile,
  isDocumentXlsxFile,
} from './documentFilesIndex';

type DocumentChatFileProps = {
  documentId: number;
  file: DocumentCommentFileDto;
  direction: 'incoming' | 'outgoing';
  canEdit?: boolean;
  disabled?: boolean;
};

function isEditableOfficeFile(filename: string): boolean {
  const ext = filename.split('.').pop()?.toLowerCase();
  return ext === 'docx' || ext === 'xlsx' || ext === 'pptx' || ext === 'pdf';
}

type ActiveChatFileMenu =
  | { source: 'context'; position: { x: number; y: number } }
  | { source: 'button'; anchorRect: ContextMenuAnchorRect };

export function DocumentChatFile({
  documentId,
  file,
  direction,
  canEdit = false,
  disabled = false,
}: DocumentChatFileProps) {
  const router = useRouter();
  const [isDownloading, setIsDownloading] = useState(false);
  const [isSavingPersonal, setIsSavingPersonal] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState<ActiveChatFileMenu | null>(null);

  const ext = getFileExtension(file.filename) || 'file';
  const isImage = isDocumentImageFile(file);
  const isPdf = isDocumentPdfFile(file);
  const isDocx = isDocumentDocxFile(file);
  const isXlsx = isDocumentXlsxFile(file);
  const isPptx = isDocumentPptxFile(file);
  const canPreview = canPreviewDocumentFile(file);
  const canOpenEditor = canEdit && isEditableOfficeFile(file.filename);
  const busy = disabled || isDownloading || isSavingPersonal;
  const isMenuOpen = activeMenu !== null;
  const keepQuickActionsVisible = isMenuOpen || isDownloading;

  const viewUrl = documentCommentFileDownloadPath(documentId, file.id, true);
  const downloadUrl = documentCommentFileDownloadPath(documentId, file.id, false);
  const editUrl = documentCommentFileEditPath(documentId, file.id, direction);

  const metaParts: string[] = [];
  if (file.size != null) metaParts.push(formatFileSize(file.size));
  if (file.editedAt) metaParts.push('ред.');
  const meta = metaParts.join(' · ');
  const menuSubtitle = [
    file.size != null ? formatFileSize(file.size) : null,
    'Из обсуждения',
    file.editedAt ? 'ред.' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  useEffect(() => {
    if (isPreviewOpen) {
      setActiveMenu(null);
    }
  }, [isPreviewOpen]);

  const closeActiveMenu = useCallback(() => {
    setActiveMenu(null);
  }, []);

  const handleContextMenu = (event: MouseEvent<HTMLElement>) => {
    if (isPreviewOpen) return;
    event.preventDefault();
    event.stopPropagation();
    setActiveMenu({
      source: 'context',
      position: { x: event.clientX, y: event.clientY },
    });
  };

  const handleMenuButtonPress = (target: Element) => {
    if (isPreviewOpen) return;
    setActiveMenu((prev) =>
      prev?.source === 'button'
        ? null
        : {
          source: 'button',
          anchorRect: readTriggerAnchorRect(target),
        },
    );
  };

  const previewEditAction = canOpenEditor ? (
    <Button
      size="sm"
      variant="primary"
      onPress={() => {
        setIsPreviewOpen(false);
        router.push(editUrl);
      }}
    >
      <Pencil className="size-4" />
      Редактировать
    </Button>
  ) : undefined;

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      await downloadDocumentCommentFile(documentId, file);
    } finally {
      setIsDownloading(false);
    }
  };

  const handleSaveToPersonal = async () => {
    setIsSavingPersonal(true);
    try {
      await saveUrlToPersonalFileGroup(downloadUrl, file.filename, file.size);
    } finally {
      setIsSavingPersonal(false);
    }
  };

  const handleOpenRow = () => {
    if (canPreview) {
      setIsPreviewOpen(true);
      return;
    }
    void handleDownload();
  };

  const activeMenuActions = activeMenu
    ? buildDocumentFileContextMenuActions({
      filename: file.filename,
      canPreview,
      canOpenEditor,
      editorUrl: canOpenEditor ? editUrl : null,
      disabled: busy,
      onPreview: () => setIsPreviewOpen(true),
      onEdit: () => router.push(editUrl),
      onDownload: () => void handleDownload(),
      onSaveToPersonal: () => void handleSaveToPersonal(),
    })
    : [];

  return (
    <>
      <div
        className={cn(
          'group border-border/50 bg-background/55 hover:bg-background/80 flex items-center gap-2 rounded-xl border px-2 py-1.5 shadow-sm transition-colors',
          isMenuOpen && 'bg-accent/10 ring-accent/50 ring-1 ring-inset',
        )}
        onContextMenu={handleContextMenu}
      >
        <button
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left outline-none focus-visible:underline disabled:cursor-not-allowed disabled:opacity-60"
          disabled={busy}
          type="button"
          onClick={handleOpenRow}
        >
          <span
            className={`flex size-8 shrink-0 items-center justify-center rounded-lg text-[10px] font-semibold text-white uppercase ${getExtensionBadgeClass(file.filename)}`}
          >
            {ext.slice(0, 4)}
          </span>
          <span className="min-w-0 flex-1">
            <span
              className={`text-foreground block truncate text-sm font-medium${canPreview ? ' underline-offset-2 hover:underline' : ''}`}
            >
              {file.filename}
            </span>
            {meta ? <span className="text-muted block truncate text-xs">{meta}</span> : null}
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-0.5">
          <div
            className={cn(
              'flex items-center gap-0.5 transition-opacity duration-150',
              keepQuickActionsVisible
                ? 'opacity-100'
                : '[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100',
            )}
          >
            {canOpenEditor ? (
              <ButtonIcon
                className="text-muted hover:text-foreground"
                isDisabled={busy}
                label="Редактировать"
                size="sm"
                variant="ghost"
                onPress={() => router.push(editUrl)}
              >
                <Pencil className="size-3.5" />
              </ButtonIcon>
            ) : null}
            <ButtonIcon
              className="text-muted hover:text-foreground"
              isDisabled={busy}
              label="Скачать"
              size="sm"
              variant="ghost"
              onPress={() => void handleDownload()}
            >
              {isDownloading ? (
                <Spinner size="sm" color="accent" />
              ) : (
                <ArrowDownToLine className="size-3.5" />
              )}
            </ButtonIcon>
          </div>
          <ButtonIcon
            aria-expanded={isMenuOpen}
            aria-haspopup="menu"
            className={cn(
              'transition-opacity duration-150',
              isMenuOpen
                ? 'bg-accent/15 text-foreground opacity-100'
                : isSavingPersonal
                  ? 'opacity-100'
                  : 'text-muted hover:text-foreground opacity-65 group-hover:opacity-100 group-focus-within:opacity-100',
            )}
            data-context-menu-trigger="true"
            isDisabled={busy}
            label={`Действия с файлом «${file.filename}»`}
            size="sm"
            tooltip="Ещё"
            variant="ghost"
            onPress={(event) => handleMenuButtonPress(event.target)}
          >
            {isSavingPersonal ? (
              <Spinner size="sm" color="accent" />
            ) : (
              <EllipsisVertical className="size-3.5" />
            )}
          </ButtonIcon>
        </div>
      </div>

      {isImage ? (
        <DialogImagePreview
          downloadUrl={downloadUrl}
          filename={file.filename}
          isOpen={isPreviewOpen}
          url={viewUrl}
          onOpenChange={setIsPreviewOpen}
          onSaveToPersonal={handleSaveToPersonal}
        />
      ) : null}

      {isDocx ? (
        <DialogDocxPreview
          actions={previewEditAction}
          downloadUrl={downloadUrl}
          filename={file.filename}
          isOpen={isPreviewOpen}
          url={viewUrl}
          onOpenChange={setIsPreviewOpen}
          onSaveToPersonal={handleSaveToPersonal}
        />
      ) : null}

      {isPdf ? (
        <DialogPdfPreview
          actions={previewEditAction}
          downloadUrl={downloadUrl}
          filename={file.filename}
          isOpen={isPreviewOpen}
          url={viewUrl}
          onOpenChange={setIsPreviewOpen}
          onSaveToPersonal={handleSaveToPersonal}
        />
      ) : null}

      {isXlsx ? (
        <DialogXlsxPreview
          actions={previewEditAction}
          downloadUrl={downloadUrl}
          filename={file.filename}
          isOpen={isPreviewOpen}
          url={viewUrl}
          onOpenChange={setIsPreviewOpen}
          onSaveToPersonal={handleSaveToPersonal}
        />
      ) : null}

      {isPptx ? (
        <DialogPptxPreview
          actions={previewEditAction}
          downloadUrl={downloadUrl}
          filename={file.filename}
          isOpen={isPreviewOpen}
          url={viewUrl}
          onOpenChange={setIsPreviewOpen}
          onSaveToPersonal={handleSaveToPersonal}
        />
      ) : null}

      <DocumentRowContextMenu
        actions={activeMenuActions}
        anchorRect={activeMenu?.source === 'button' ? activeMenu.anchorRect : null}
        isOpen={isMenuOpen}
        position={activeMenu?.source === 'context' ? activeMenu.position : null}
        subtitle={menuSubtitle}
        title={file.filename}
        onClose={closeActiveMenu}
      />
    </>
  );
}
