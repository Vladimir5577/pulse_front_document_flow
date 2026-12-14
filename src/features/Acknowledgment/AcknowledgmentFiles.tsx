'use client';

import { ArrowDownToLine, EllipsisVertical } from '@gravity-ui/icons';
import { Button, Label, Spinner } from '@heroui/react';
import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react';

import { AttachmentAddZone } from '@/components/Attachments/AttachmentAddZone';
import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { DialogDocxPreview } from '@/components/DialogDocxPreview';
import { DialogImagePreview } from '@/components/DialogImagePreview';
import { DialogPdfPreview } from '@/components/DialogPdfPreview';
import { DialogPptxPreview } from '@/components/DialogPptxPreview';
import { DialogXlsxPreview } from '@/components/DialogXlsxPreview';
import {
  buildDocumentFileContextMenuActions,
  readTriggerAnchorRect,
} from '@/features/DocumentsFlow/DocumentDetail/buildDocumentFileContextMenu';
import {
  canPreviewDocumentFile,
  getExtensionBadgeClass,
  getFileExtension,
  groupDocumentFilesByMonth,
  isDocumentDocxFile,
  isDocumentImageFile,
  isDocumentPdfFile,
  isDocumentPptxFile,
  isDocumentXlsxFile,
} from '@/features/DocumentsFlow/DocumentDetail/documentFilesIndex';
import {
  DocumentRowContextMenu,
  type ContextMenuAnchorRect,
} from '@/features/DocumentsFlow/DocumentsFlowRowPrototype';
import { saveUrlToPersonalFileGroup } from '@/features/FileGroups/api';
import { downloadAuthedFile } from '@/lib/download';
import { cn, formatDateTime, formatFileSize } from '@/lib/utils';
import type { AckFile } from '@/types/features/acknowledgment';

import { ACK_FILES_HINT } from './constants';
import { ackFileDownloadPath } from './utils';

type PreviewKind = 'pdf' | 'image' | 'docx' | 'xlsx' | 'pptx';

type AcknowledgmentFilesProps = {
  documentId: number;
  files: AckFile[];
  canUpload?: boolean;
  isUploading?: boolean;
  onUpload?: (files: File[]) => void | Promise<void>;
  onDelete?: (file: AckFile) => void | Promise<void>;
};

function previewKind(file: Pick<AckFile, 'name'>): PreviewKind | null {
  const input = { filename: file.name };
  if (isDocumentPdfFile(input)) return 'pdf';
  if (isDocumentImageFile(input)) return 'image';
  if (isDocumentDocxFile(input)) return 'docx';
  if (isDocumentXlsxFile(input)) return 'xlsx';
  if (isDocumentPptxFile(input)) return 'pptx';
  return null;
}

function formatAckFileMeta(file: AckFile): string {
  const parts: string[] = [];
  if (file.size != null) parts.push(formatFileSize(file.size));
  if (file.createdAt) parts.push(formatDateTime(file.createdAt));
  return parts.join(' · ');
}

type ActiveAckFileMenu =
  | { source: 'context'; fileId: number; position: { x: number; y: number } }
  | { source: 'button'; fileId: number; anchorRect: ContextMenuAnchorRect };

export function AcknowledgmentFiles({
  documentId,
  files,
  canUpload = false,
  isUploading = false,
  onUpload,
  onDelete,
}: AcknowledgmentFilesProps) {
  const confirmDialog = useConfirm();
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [savingPersonalId, setSavingPersonalId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [preview, setPreview] = useState<{ file: AckFile; kind: PreviewKind } | null>(null);
  const [activeMenu, setActiveMenu] = useState<ActiveAckFileMenu | null>(null);

  useEffect(() => {
    if (preview != null) {
      setActiveMenu(null);
    }
  }, [preview]);

  useEffect(() => {
    setActiveMenu(null);
  }, [documentId]);

  const groups = useMemo(() => {
    const sorted = [...files].sort((a, b) => {
      const aTime = a.createdAt ? Date.parse(a.createdAt) : 0;
      const bTime = b.createdAt ? Date.parse(b.createdAt) : 0;
      if (Number.isNaN(aTime) && Number.isNaN(bTime)) return 0;
      if (Number.isNaN(aTime)) return 1;
      if (Number.isNaN(bTime)) return -1;
      return bTime - aTime;
    });
    return groupDocumentFilesByMonth(sorted);
  }, [files]);

  const handleDownload = async (file: AckFile) => {
    setDownloadingId(file.id);
    try {
      await downloadAuthedFile(ackFileDownloadPath(documentId, file.id), file.name);
    } finally {
      setDownloadingId(null);
    }
  };

  const handleSaveToPersonal = async (file: AckFile) => {
    setSavingPersonalId(file.id);
    try {
      await saveUrlToPersonalFileGroup(
        ackFileDownloadPath(documentId, file.id),
        file.name,
        file.size,
      );
    } finally {
      setSavingPersonalId(null);
    }
  };

  const handleDelete = async (file: AckFile) => {
    if (!onDelete) return;
    const ok = await confirmDialog({
      title: 'Удалить файл?',
      message: `«${file.name}» будет удалён из черновика.`,
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!ok) return;
    setDeletingId(file.id);
    try {
      await onDelete(file);
    } finally {
      setDeletingId(null);
    }
  };

  const handleOpenRow = (file: AckFile) => {
    const kind = previewKind(file);
    if (kind) {
      setPreview({ file, kind });
      return;
    }
    void handleDownload(file);
  };

  const handleFileContextMenu = (file: AckFile, event: MouseEvent<HTMLElement>) => {
    if (preview != null) return;
    event.preventDefault();
    event.stopPropagation();
    setActiveMenu({
      source: 'context',
      fileId: file.id,
      position: { x: event.clientX, y: event.clientY },
    });
  };

  const handleMenuButtonPress = (file: AckFile, target: Element) => {
    if (preview != null) return;
    setActiveMenu((prev) =>
      prev?.source === 'button' && prev.fileId === file.id
        ? null
        : {
          source: 'button',
          fileId: file.id,
          anchorRect: readTriggerAnchorRect(target),
        },
    );
  };

  const closeActiveMenu = useCallback(() => {
    setActiveMenu(null);
  }, []);

  const activeMenuFile = activeMenu
    ? (files.find((item) => item.id === activeMenu.fileId) ?? null)
    : null;

  const activeMenuActions = (() => {
    if (!activeMenuFile) return [];
    const kind = previewKind(activeMenuFile);
    const disabled =
      isUploading ||
      downloadingId === activeMenuFile.id ||
      deletingId === activeMenuFile.id ||
      savingPersonalId === activeMenuFile.id;

    return buildDocumentFileContextMenuActions({
      filename: activeMenuFile.name,
      canPreview: kind !== null,
      canDelete: Boolean(onDelete),
      disabled,
      onPreview: kind ? () => setPreview({ file: activeMenuFile, kind }) : undefined,
      onDownload: () => void handleDownload(activeMenuFile),
      onSaveToPersonal: () => void handleSaveToPersonal(activeMenuFile),
      onDelete: onDelete ? () => void handleDelete(activeMenuFile) : undefined,
    });
  })();

  const previewOpen = preview != null;

  return (
    <div className="flex flex-col gap-4">
      {files.length > 0 ? (
        <div className="border-border bg-default flex flex-col gap-4 rounded-xl border p-2">
          {groups.map((group, index) => (
            <section key={group.key} className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2 px-1">
                <h3 className="text-muted text-xs font-medium tracking-wide uppercase">
                  {group.label}
                </h3>
                {index === 0 ? (
                  <AcknowledgmentDownloadAllButton documentId={documentId} files={files} />
                ) : null}
              </div>
              <ul className="flex flex-col">
                {group.files.map((file) => {
                  const ext = getFileExtension(file.name) || 'file';
                  const isDownloading = downloadingId === file.id;
                  const isSavingPersonal = savingPersonalId === file.id;
                  const isDeleting = deletingId === file.id;
                  const isMenuBusy = isSavingPersonal || isDeleting;
                  const actionsDisabled = isUploading || isDownloading || isMenuBusy;
                  const meta = formatAckFileMeta(file);
                  const canPreview = canPreviewDocumentFile({ filename: file.name });
                  const isRowMenuOpen = activeMenu?.fileId === file.id;
                  const keepQuickActionsVisible = isRowMenuOpen || isDownloading;

                  return (
                    <li key={file.id}>
                      <div
                        className={cn(
                          'group hover:bg-default/60 flex items-center gap-2 rounded-xl px-2 py-1.5 transition-colors',
                          isRowMenuOpen && 'bg-accent/10 ring-accent/50 ring-1 ring-inset',
                        )}
                        onContextMenu={(event) => handleFileContextMenu(file, event)}
                      >
                        <button
                          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-0.5 text-left outline-none focus-visible:underline disabled:cursor-not-allowed disabled:opacity-60"
                          disabled={actionsDisabled}
                          type="button"
                          onClick={() => handleOpenRow(file)}
                        >
                          <span
                            className={`flex size-10 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold text-white uppercase ${getExtensionBadgeClass(file.name)}`}
                          >
                            {ext.slice(0, 4)}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span
                              className={`text-foreground block truncate text-sm font-medium${canPreview ? ' underline-offset-2 hover:underline' : ''}`}
                            >
                              {file.name}
                            </span>
                            <span className="text-muted block truncate text-xs">
                              {meta || '—'}
                            </span>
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
                            <ButtonIcon
                              className="text-muted hover:text-foreground"
                              isDisabled={actionsDisabled}
                              label="Скачать"
                              size="sm"
                              variant="ghost"
                              onPress={() => void handleDownload(file)}
                            >
                              {isDownloading ? (
                                <Spinner size="sm" color="accent" />
                              ) : (
                                <ArrowDownToLine className="size-4" />
                              )}
                            </ButtonIcon>
                          </div>
                          <ButtonIcon
                            aria-expanded={isRowMenuOpen}
                            aria-haspopup="menu"
                            className={cn(
                              'transition-opacity duration-150',
                              isRowMenuOpen
                                ? 'bg-accent/15 text-foreground opacity-100'
                                : isMenuBusy
                                  ? 'opacity-100'
                                  : 'text-muted hover:text-foreground opacity-65 group-hover:opacity-100 group-focus-within:opacity-100',
                            )}
                            data-context-menu-trigger="true"
                            isDisabled={actionsDisabled}
                            label={`Действия с файлом «${file.name}»`}
                            size="sm"
                            tooltip="Ещё"
                            variant="ghost"
                            onPress={(event) => handleMenuButtonPress(file, event.target)}
                          >
                            {isMenuBusy ? (
                              <Spinner size="sm" color="accent" />
                            ) : (
                              <EllipsisVertical className="size-4" />
                            )}
                          </ButtonIcon>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <p className="text-muted text-sm">Файлов пока нет</p>
      )}

      {canUpload && onUpload ? (
        <div className="border-border bg-default flex flex-col gap-2 rounded-xl border p-3">
          <Label>Прикрепить к документу</Label>
          <AttachmentAddZone
            disabled={isUploading}
            isUploading={isUploading}
            onAttachmentAdd={onUpload}
          />
          <p className="text-muted text-xs">{ACK_FILES_HINT}</p>
        </div>
      ) : null}

      {preview?.kind === 'pdf' ? (
        <DialogPdfPreview
          filename={preview.file.name}
          isOpen={previewOpen}
          url={ackFileDownloadPath(documentId, preview.file.id, true)}
          downloadUrl={ackFileDownloadPath(documentId, preview.file.id)}
          onOpenChange={(open) => {
            if (!open) setPreview(null);
          }}
          onSaveToPersonal={() => handleSaveToPersonal(preview.file)}
        />
      ) : null}
      {preview?.kind === 'image' ? (
        <DialogImagePreview
          filename={preview.file.name}
          isOpen={previewOpen}
          url={ackFileDownloadPath(documentId, preview.file.id, true)}
          downloadUrl={ackFileDownloadPath(documentId, preview.file.id)}
          onOpenChange={(open) => {
            if (!open) setPreview(null);
          }}
          onSaveToPersonal={() => handleSaveToPersonal(preview.file)}
        />
      ) : null}
      {preview?.kind === 'docx' ? (
        <DialogDocxPreview
          filename={preview.file.name}
          isOpen={previewOpen}
          url={ackFileDownloadPath(documentId, preview.file.id, true)}
          downloadUrl={ackFileDownloadPath(documentId, preview.file.id)}
          onOpenChange={(open) => {
            if (!open) setPreview(null);
          }}
          onSaveToPersonal={() => handleSaveToPersonal(preview.file)}
        />
      ) : null}
      {preview?.kind === 'xlsx' ? (
        <DialogXlsxPreview
          filename={preview.file.name}
          isOpen={previewOpen}
          url={ackFileDownloadPath(documentId, preview.file.id, true)}
          downloadUrl={ackFileDownloadPath(documentId, preview.file.id)}
          onOpenChange={(open) => {
            if (!open) setPreview(null);
          }}
          onSaveToPersonal={() => handleSaveToPersonal(preview.file)}
        />
      ) : null}
      {preview?.kind === 'pptx' ? (
        <DialogPptxPreview
          filename={preview.file.name}
          isOpen={previewOpen}
          url={ackFileDownloadPath(documentId, preview.file.id, true)}
          downloadUrl={ackFileDownloadPath(documentId, preview.file.id)}
          onOpenChange={(open) => {
            if (!open) setPreview(null);
          }}
          onSaveToPersonal={() => handleSaveToPersonal(preview.file)}
        />
      ) : null}

      <DocumentRowContextMenu
        actions={activeMenuActions}
        anchorRect={activeMenu?.source === 'button' ? activeMenu.anchorRect : null}
        isOpen={activeMenu !== null && activeMenuFile !== null}
        position={activeMenu?.source === 'context' ? activeMenu.position : null}
        subtitle={activeMenuFile ? formatAckFileMeta(activeMenuFile) || undefined : undefined}
        title={activeMenuFile?.name}
        onClose={closeActiveMenu}
      />
    </div>
  );
}

function AcknowledgmentDownloadAllButton({
  documentId,
  files,
}: {
  documentId: number;
  files: AckFile[];
}) {
  const [busy, setBusy] = useState(false);

  if (files.length === 0) return null;

  return (
    <Button
      size="sm"
      variant="tertiary"
      isDisabled={busy}
      onPress={async () => {
        setBusy(true);
        try {
          for (const file of files) {
            await downloadAuthedFile(ackFileDownloadPath(documentId, file.id), file.name);
          }
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? <Spinner size="sm" color="current" /> : <ArrowDownToLine className="size-4" />}
      Скачать все
    </Button>
  );
}
