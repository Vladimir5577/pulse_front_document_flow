'use client';

import {
  ArrowDownToLine,
  EllipsisVertical,
  FileLetterP,
  FileLetterW,
  FileLetterX,
  FileText,
  Pencil,
  Plus,
  SealCheck,
} from '@gravity-ui/icons';
import { Button, Dropdown, Label, Spinner } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react';

import { AttachmentAddZone } from '@/components/Attachments/AttachmentAddZone';
import { ButtonIcon } from '@/components/ButtonIcon';
import {
  ContextMenu,
  type ContextMenuAnchorRect,
} from '@/components/ContextMenu';
import { useConfirm, usePrompt } from '@/components/Dialog';
import { getOversizedAttachmentFiles } from '@/components/Attachments/utils';
import { DialogDocxPreview } from '@/components/DialogDocxPreview';
import { DialogImagePreview } from '@/components/DialogImagePreview';
import { DialogPdfPreview } from '@/components/DialogPdfPreview';
import { DialogPptxPreview } from '@/components/DialogPptxPreview';
import { DialogXlsxPreview } from '@/components/DialogXlsxPreview';
import { toast } from '@/components/Toast';
import { saveUrlToPersonalFileGroup } from '@/features/FileGroups/api';
import {
  downloadOutgoingDocumentAttachment,
  outgoingAttachmentDownloadPath,
} from '@/features/DocumentsFlow/documentAttachmentUtils';
import {
  documentCommentFileDownloadPath,
  documentCommentFileEditPath,
  downloadDocumentCommentFile,
} from '@/features/DocumentsFlow/documentCommentUtils';
import { cn, formatFileSize } from '@/lib/utils';
import { useAppDispatch } from '@/redux/hooks';
import {
  convertAttachmentToPdf,
  createOutgoingOfficeFile,
  deleteOutgoingDocumentAttachment,
  renameOutgoingDocumentAttachment,
  uploadOutgoingDocumentAttachments,
} from '@/redux/documentsFlow/documentsFlowThunkAttachments';
import { renameDocumentCommentFile } from '@/redux/documentsFlow/documentsFlowThunkComments';
import {
  fetchIncomingDocument,
  fetchOutgoingDocument,
} from '@/redux/documentsFlow/documentsFlowThunk';
import type {
  DocumentAttachmentDto,
  DocumentCommentDto,
  DocumentCommentFileDto,
  DocumentOfficeTemplate,
} from '@/types/features/documentsFlow';

import {
  buildDocumentFilesIndex,
  canPreviewDocumentFile,
  getExtensionBadgeClass,
  getFileExtension,
  groupDocumentFilesBySource,
  isDocumentDocxFile,
  isDocumentImageFile,
  isDocumentPdfFile,
  isDocumentPptxFile,
  isDocumentXlsxFile,
  type DocumentIndexedFile,
} from './documentFilesIndex';
import {
  buildDocumentFileContextMenuActions,
  readTriggerAnchorRect,
} from './buildDocumentFileContextMenu';
import { DocumentFileSignDialog } from './DocumentFileSignDialog';
import { formatDateTime } from './documentDetailUtils';

const UPLOAD_FILES_HINT =
  'PDF, DOC, DOCX, XLSX, PPTX, JPEG, PNG, WEBP — до 10 МБ. Файлы обсуждения добавляйте в чате на вкладке «Основное».';

type DocumentFilesSectionProps = {
  documentId: number;
  files: DocumentAttachmentDto[];
  comments?: DocumentCommentDto[];
  canEdit?: boolean;
  /** Исходящий, который можно править: docx, xlsx, pptx и pdf открываются в редакторе. */
  canEditOffice?: boolean;
  /** Для документов с готовым бланком рядом с «Создать» есть кнопка «Из шаблона». */
  officeTemplate?: DocumentOfficeTemplate;
  direction?: 'outgoing' | 'incoming';
};

function formatFileMeta(file: DocumentIndexedFile): string {
  const parts: string[] = [];
  if (file.size != null) parts.push(formatFileSize(file.size));
  if (file.createdAt) parts.push(formatDateTime(file.createdAt));
  if (file.source === 'comment' && file.authorName) parts.push(file.authorName);
  return parts.join(' · ');
}

function formatFileMenuSubtitle(file: DocumentIndexedFile): string {
  const parts: string[] = [];
  if (file.size != null) parts.push(formatFileSize(file.size));
  parts.push(file.source === 'comment' ? 'Из обсуждения' : 'Файл документа');
  if (file.source === 'comment' && file.authorName) parts.push(file.authorName);
  return parts.join(' · ');
}

type ActiveFileMenu =
  | { source: 'context'; fileKey: string; position: { x: number; y: number } }
  | { source: 'button'; fileKey: string; anchorRect: ContextMenuAnchorRect };

function fileViewUrl(documentId: number, file: DocumentIndexedFile): string {
  if (file.source === 'document') {
    return outgoingAttachmentDownloadPath(documentId, file.id, true);
  }
  return documentCommentFileDownloadPath(documentId, file.id, true);
}

function fileDownloadUrl(documentId: number, file: DocumentIndexedFile): string {
  if (file.source === 'document') {
    return outgoingAttachmentDownloadPath(documentId, file.id, false);
  }
  return documentCommentFileDownloadPath(documentId, file.id, false);
}

export function DocumentFilesSection({
  documentId,
  files,
  comments = [],
  canEdit = false,
  canEditOffice = false,
  officeTemplate,
  direction = 'outgoing',
}: DocumentFilesSectionProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const confirmDialog = useConfirm();
  const promptDialog = usePrompt();
  const [isBusy, setIsBusy] = useState(false);
  const [renamingKey, setRenamingKey] = useState<string | null>(null);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [savingPersonalKey, setSavingPersonalKey] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [previewFile, setPreviewFile] = useState<DocumentIndexedFile | null>(null);
  const [signFile, setSignFile] = useState<DocumentIndexedFile | null>(null);
  const [convertingId, setConvertingId] = useState<number | null>(null);
  const [activeMenu, setActiveMenu] = useState<ActiveFileMenu | null>(null);

  const indexedFiles = useMemo(
    () => buildDocumentFilesIndex(files, comments),
    [comments, files],
  );
  const groups = useMemo(() => groupDocumentFilesBySource(indexedFiles), [indexedFiles]);
  const totalCount = indexedFiles.length;
  const hasOpenModal = previewFile != null || signFile != null;

  useEffect(() => {
    if (hasOpenModal) {
      setActiveMenu(null);
    }
  }, [hasOpenModal]);

  useEffect(() => {
    setActiveMenu(null);
  }, [documentId]);

  const refreshFiles = useCallback(async () => {
    if (direction === 'incoming') {
      await dispatch(fetchIncomingDocument(documentId));
      return;
    }
    await dispatch(fetchOutgoingDocument(documentId));
  }, [direction, dispatch, documentId]);

  const handleCreateInEditor = useCallback(
    async (format: 'docx' | 'xlsx' | 'pptx' | 'pdf', template?: DocumentOfficeTemplate) => {
      if (!canEdit || direction !== 'outgoing') return;

      setIsBusy(true);
      try {
        const created = await dispatch(createOutgoingOfficeFile(documentId, format, template));
        await refreshFiles();
        router.push(`/document-out/${documentId}/files/${created.id}/edit`);
      } catch {
        // apiFetch показывает toast
      } finally {
        setIsBusy(false);
      }
    },
    [canEdit, direction, dispatch, documentId, refreshFiles, router],
  );

  const handleAttachmentAdd = useCallback(
    async (newFiles: File[]) => {
      if (!canEdit || newFiles.length === 0) return;

      const oversizedFiles = getOversizedAttachmentFiles(newFiles);
      if (oversizedFiles.length > 0) {
        const names = oversizedFiles.map((file) => `«${file.name}»`).join(', ');
        toast.error('Файл слишком большой', {
          description:
            oversizedFiles.length === 1
              ? `${names} больше 10 МБ. Загрузка отменена.`
              : `${names} больше 10 МБ. Загрузка всех файлов отменена.`,
        });
        return;
      }

      setIsBusy(true);
      try {
        await dispatch(uploadOutgoingDocumentAttachments(documentId, newFiles));
        await refreshFiles();
        toast.success(
          newFiles.length === 1 ? 'Файл прикреплён' : `Прикреплено файлов: ${newFiles.length}`,
        );
      } finally {
        setIsBusy(false);
      }
    },
    [canEdit, dispatch, documentId, refreshFiles],
  );

  const handleDownload = async (item: DocumentIndexedFile) => {
    setDownloadingKey(item.key);
    try {
      if (item.source === 'document') {
        await downloadOutgoingDocumentAttachment(documentId, {
          id: item.id,
          filename: item.filename,
          size: item.size,
          contentType: item.contentType,
          createdAt: item.createdAt,
        });
        return;
      }

      const commentFile: DocumentCommentFileDto = {
        id: item.id,
        filename: item.filename,
        size: item.size,
        contentType: item.contentType,
        createdAt: item.createdAt,
      };
      await downloadDocumentCommentFile(documentId, commentFile);
    } finally {
      setDownloadingKey(null);
    }
  };

  const handleSaveToPersonal = async (item: DocumentIndexedFile) => {
    setSavingPersonalKey(item.key);
    try {
      await saveUrlToPersonalFileGroup(
        fileDownloadUrl(documentId, item),
        item.filename,
        item.size,
      );
    } finally {
      setSavingPersonalKey(null);
    }
  };

  const handleRename = async (item: DocumentIndexedFile) => {
    const ext = getFileExtension(item.filename);
    const next = await promptDialog({
      title: ext ? `Переименовать (.${ext})` : 'Переименовать',
      label: 'Имя файла',
      defaultValue: item.filename,
      required: true,
      confirmLabel: 'Сохранить',
    });
    const filename = next?.trim();
    if (!filename || filename === item.filename) return;

    setRenamingKey(item.key);
    try {
      let finalFilename = filename;
      if (item.source === 'document') {
        const renamed = await dispatch(
          renameOutgoingDocumentAttachment(documentId, item.id, filename),
        );
        finalFilename = renamed.filename;
      } else {
        await dispatch(renameDocumentCommentFile(documentId, item.id, filename));
      }
      await refreshFiles();
      toast.success(
        finalFilename === filename
          ? 'Файл переименован'
          : `Файл переименован в «${finalFilename}»`,
      );
    } catch {
      // apiFetch показывает toast
    } finally {
      setRenamingKey(null);
    }
  };

  const handleDeleteDocumentFile = async (item: DocumentIndexedFile) => {
    if (!canEdit || item.source !== 'document') return;

    const confirmed = await confirmDialog({
      title: `Удалить «${item.filename}»?`,
      confirmLabel: 'Да',
      cancelLabel: 'Нет',
      danger: true,
    });
    if (!confirmed) return;

    setDeletingId(item.id);
    try {
      await dispatch(deleteOutgoingDocumentAttachment(documentId, item.id));
      await refreshFiles();
      toast.success('Файл удалён');
    } finally {
      setDeletingId(null);
    }
  };

  const handleConvertToPdf = async (item: DocumentIndexedFile) => {
    setConvertingId(item.id);
    try {
      await dispatch(convertAttachmentToPdf(documentId, item.id));
      await refreshFiles();
      toast.success('PDF сохранён рядом', {
        description: 'Проверьте вёрстку перед подписанием.',
      });
    } catch {
      // apiFetch показывает toast
    } finally {
      setConvertingId(null);
    }
  };

  const handleOpenRow = (item: DocumentIndexedFile) => {
    if (canPreviewDocumentFile(item)) {
      setPreviewFile(item);
      return;
    }
    void handleDownload(item);
  };

  const fileEditorPath = (item: DocumentIndexedFile) =>
    item.source === 'comment'
      ? documentCommentFileEditPath(documentId, item.id, direction)
      : `/document-out/${documentId}/files/${item.id}/edit`;

  const openFileEditor = (item: DocumentIndexedFile) => {
    router.push(fileEditorPath(item));
  };

  const handleFileContextMenu = (item: DocumentIndexedFile, event: MouseEvent<HTMLElement>) => {
    if (hasOpenModal) return;
    event.preventDefault();
    event.stopPropagation();
    setActiveMenu({
      source: 'context',
      fileKey: item.key,
      position: { x: event.clientX, y: event.clientY },
    });
  };

  const handleMenuButtonPress = (item: DocumentIndexedFile, target: Element) => {
    if (hasOpenModal) return;
    setActiveMenu((prev) =>
      prev?.source === 'button' && prev.fileKey === item.key
        ? null
        : {
          source: 'button',
          fileKey: item.key,
          anchorRect: readTriggerAnchorRect(target),
        },
    );
  };

  const closeActiveMenu = useCallback(() => {
    setActiveMenu(null);
  }, []);

  const activeMenuFile = activeMenu
    ? (indexedFiles.find((item) => item.key === activeMenu.fileKey) ?? null)
    : null;

  const activeMenuActions = (() => {
    if (!activeMenuFile) return [];
    const ext = getFileExtension(activeMenuFile.filename) || 'file';
    const isDownloading = downloadingKey === activeMenuFile.key;
    const isSavingPersonal = savingPersonalKey === activeMenuFile.key;
    const isDeleting = deletingId === activeMenuFile.id && activeMenuFile.source === 'document';
    const isConverting =
      convertingId === activeMenuFile.id && activeMenuFile.source === 'document';
    const isRenaming = renamingKey === activeMenuFile.key;
    const disabled = isBusy || isDownloading || isSavingPersonal || isDeleting || isConverting || isRenaming;
    const isOffice = ext === 'docx' || ext === 'xlsx' || ext === 'pptx' || ext === 'pdf';
    const canOpenEditor =
      isOffice &&
      (activeMenuFile.source === 'comment'
        ? activeMenuFile.canEdit === true
        : canEditOffice);

    return buildDocumentFileContextMenuActions({
      filename: activeMenuFile.filename,
      canPreview: canPreviewDocumentFile(activeMenuFile),
      canOpenEditor,
      editorUrl: canOpenEditor ? fileEditorPath(activeMenuFile) : null,
      canRename: canOpenEditor,
      canSignPdf: activeMenuFile.source === 'document' && ext === 'pdf',
      canConvertToPdf: canEdit && activeMenuFile.source === 'document' && ext === 'docx',
      canDelete: canEdit && activeMenuFile.source === 'document',
      disabled,
      onPreview: () => setPreviewFile(activeMenuFile),
      onEdit: () => openFileEditor(activeMenuFile),
      onDownload: () => void handleDownload(activeMenuFile),
      onSaveToPersonal: () => void handleSaveToPersonal(activeMenuFile),
      onSignPdf: () => setSignFile(activeMenuFile),
      onConvertToPdf: () => void handleConvertToPdf(activeMenuFile),
      onRename: () => void handleRename(activeMenuFile),
      onDelete: () => void handleDeleteDocumentFile(activeMenuFile),
    });
  })();

  const previewOpen = previewFile != null;
  const previewViewUrl = previewFile ? fileViewUrl(documentId, previewFile) : '';
  const previewDownloadUrl = previewFile ? fileDownloadUrl(documentId, previewFile) : '';
  const previewExt = previewFile ? getFileExtension(previewFile.filename) : '';
  const canEditPreviewFile =
    previewFile != null &&
    (previewExt === 'docx' || previewExt === 'xlsx' || previewExt === 'pptx' || previewExt === 'pdf') &&
    (previewFile.source === 'comment' ? previewFile.canEdit === true : canEditOffice);
  const previewEditAction = canEditPreviewFile && previewFile ? (
    <Button
      size="sm"
      variant="primary"
      onPress={() => {
        const target = previewFile;
        setPreviewFile(null);
        openFileEditor(target);
      }}
    >
      <Pencil className="size-4" />
      Редактировать
    </Button>
  ) : undefined;
  const canSignPreviewPdf =
    previewFile != null && previewFile.source === 'document' && previewExt === 'pdf';
  const previewSignAction = canSignPreviewPdf && previewFile ? (
    <Button
      size="sm"
      variant={canEditPreviewFile ? 'secondary' : 'primary'}
      onPress={() => {
        const target = previewFile;
        setPreviewFile(null);
        setSignFile(target);
      }}
    >
      <SealCheck className="size-4" />
      Подписать
    </Button>
  ) : undefined;
  const previewPdfActions =
    previewEditAction || previewSignAction ? (
      <>
        {previewEditAction}
        {previewSignAction}
      </>
    ) : undefined;

  const canCreateOffice = canEdit && direction === 'outgoing';

  return (
    <div className="border-border bg-default/50 flex flex-col overflow-hidden rounded-xl border">
      <div className="border-border flex flex-wrap items-center justify-between gap-2 border-b px-3.5 py-2.5">
        <div className="flex items-center gap-1.5">
          <h2 className="text-foreground text-sm font-medium">Файлы</h2>
          {totalCount > 0 ? (
            <span className="text-muted text-xs tabular-nums">· {totalCount}</span>
          ) : null}
        </div>
        {canCreateOffice ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {officeTemplate ? (
              <Button
                isDisabled={isBusy}
                size="sm"
                variant="secondary"
                onPress={() => void handleCreateInEditor('docx', officeTemplate)}
              >
                <FileLetterW className="size-4 shrink-0 text-blue-600" />
                Создать из шаблона
              </Button>
            ) : null}
            <Dropdown>
              <Button isDisabled={isBusy} size="sm" variant="secondary">
                <Plus className="size-4" />
                Создать файл
              </Button>
              <Dropdown.Popover placement="bottom end" className="min-w-[240px]">
                <Dropdown.Menu
                  aria-label="Формат файла"
                  onAction={(key) => {
                    if (key === 'docx' || key === 'xlsx' || key === 'pptx' || key === 'pdf') {
                      void handleCreateInEditor(key);
                    }
                  }}
                >
                  <Dropdown.Item id="docx" textValue="Документ Word">
                    <FileLetterW className="size-4 shrink-0 text-blue-600" />
                    <Label>Документ Word (.docx)</Label>
                  </Dropdown.Item>
                  <Dropdown.Item id="xlsx" textValue="Таблица Excel">
                    <FileLetterX className="size-4 shrink-0 text-emerald-600" />
                    <Label>Таблица Excel (.xlsx)</Label>
                  </Dropdown.Item>
                  <Dropdown.Item id="pptx" textValue="Презентация PowerPoint">
                    <FileLetterP className="size-4 shrink-0 text-orange-500" />
                    <Label>Презентация PowerPoint (.pptx)</Label>
                  </Dropdown.Item>
                  <Dropdown.Item id="pdf" textValue="Документ PDF">
                    <FileText className="text-danger size-4 shrink-0" />
                    <Label>Документ PDF (.pdf)</Label>
                  </Dropdown.Item>
                </Dropdown.Menu>
              </Dropdown.Popover>
            </Dropdown>
          </div>
        ) : null}
      </div>

      {totalCount > 0 ? (
        <div className="flex flex-col gap-3 p-2">
          {groups.map((group, index) => {
            const showGroupHeader = groups.length > 1 || group.key === 'comment';

            return (
              <section
                key={group.key}
                className={index > 0 ? 'border-border flex flex-col gap-1 border-t pt-3' : 'flex flex-col gap-1'}
              >
                {showGroupHeader ? (
                  <div className="flex items-center gap-1.5 px-2 pt-0.5">
                    <h3 className="text-muted text-xs font-medium tracking-wide uppercase">
                      {group.label}
                    </h3>
                    <span className="text-muted text-xs tabular-nums">
                      · {group.files.length}
                    </span>
                  </div>
                ) : null}
                <ul className="flex flex-col">
                  {group.files.map((file) => {
                    const ext = getFileExtension(file.filename) || 'file';
                    const isDownloading = downloadingKey === file.key;
                    const isSavingPersonal = savingPersonalKey === file.key;
                    const isDeleting = deletingId === file.id && file.source === 'document';
                    const isConverting = convertingId === file.id && file.source === 'document';
                    const isRenaming = renamingKey === file.key;
                    const isMenuBusy = isSavingPersonal || isDeleting || isConverting || isRenaming;
                    const actionsDisabled = isBusy || isDownloading || isMenuBusy;
                    const meta = formatFileMeta(file);
                    const canPreview = canPreviewDocumentFile(file);
                    const isOffice = ext === 'docx' || ext === 'xlsx' || ext === 'pptx' || ext === 'pdf';
                    const canOpenEditor =
                      isOffice &&
                      (file.source === 'comment'
                        ? file.canEdit === true
                        : canEditOffice);

                    const isRowMenuOpen = activeMenu?.fileKey === file.key;
                    const keepQuickActionsVisible = isRowMenuOpen || isDownloading;

                    return (
                      <li key={file.key}>
                        <div
                          className={cn(
                            'group hover:bg-default flex items-center gap-2 rounded-xl px-2 py-1.5 transition-colors',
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
                              className={`flex size-10 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold text-white uppercase ${getExtensionBadgeClass(file.filename)}`}
                            >
                              {ext.slice(0, 4)}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span
                                className={`text-foreground block truncate text-sm font-medium${canPreview ? ' underline-offset-2 hover:underline' : ''}`}
                              >
                                {file.filename}
                              </span>
                              <span className="text-muted block truncate text-xs">
                                {meta || '—'}
                              </span>
                              {file.signers && file.signers.length > 0 ? (
                                <span className="text-muted block truncate text-xs">
                                  Подписали: {file.signers.join(', ')}
                                </span>
                              ) : null}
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
                                  isDisabled={actionsDisabled}
                                  label="Редактировать"
                                  size="sm"
                                  variant="ghost"
                                  onPress={() => openFileEditor(file)}
                                >
                                  <Pencil className="size-4" />
                                </ButtonIcon>
                              ) : null}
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
                              label={`Действия с файлом «${file.filename}»`}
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
            );
          })}
        </div>
      ) : canEdit ? (
        <div className="flex flex-col gap-2.5 p-3">
          <AttachmentAddZone
            allowPortalFiles
            disabled={isBusy}
            isUploading={isBusy}
            onAttachmentAdd={handleAttachmentAdd}
          />
          <p className="text-muted text-xs">{UPLOAD_FILES_HINT}</p>
        </div>
      ) : (
        <p className="text-muted px-3.5 py-6 text-center text-sm">Файлов пока нет</p>
      )}

      {totalCount > 0 && canEdit ? (
        <div className="border-border flex flex-col gap-2 border-t p-3">
          <AttachmentAddZone
            allowPortalFiles
            compact
            disabled={isBusy}
            isUploading={isBusy}
            onAttachmentAdd={handleAttachmentAdd}
          />
          <p className="text-muted text-xs">{UPLOAD_FILES_HINT}</p>
        </div>
      ) : null}

      {signFile ? (
        <DocumentFileSignDialog
          documentId={documentId}
          fileId={signFile.id}
          filename={signFile.filename}
          isOpen
          onOpenChange={(open) => {
            if (!open) {
              setSignFile(null);
              void refreshFiles();
            }
          }}
        />
      ) : null}

      {previewFile && isDocumentImageFile(previewFile) ? (
        <DialogImagePreview
          downloadUrl={previewDownloadUrl}
          filename={previewFile.filename}
          isOpen={previewOpen}
          url={previewViewUrl}
          onOpenChange={(open) => {
            if (!open) setPreviewFile(null);
          }}
          onSaveToPersonal={() => handleSaveToPersonal(previewFile)}
        />
      ) : null}

      {previewFile && isDocumentDocxFile(previewFile) ? (
        <DialogDocxPreview
          actions={previewEditAction}
          downloadUrl={previewDownloadUrl}
          filename={previewFile.filename}
          isOpen={previewOpen}
          url={previewViewUrl}
          onOpenChange={(open) => {
            if (!open) setPreviewFile(null);
          }}
          onSaveToPersonal={() => handleSaveToPersonal(previewFile)}
        />
      ) : null}

      {previewFile && isDocumentPdfFile(previewFile) ? (
        <DialogPdfPreview
          actions={previewPdfActions}
          downloadUrl={previewDownloadUrl}
          filename={previewFile.filename}
          isOpen={previewOpen}
          url={previewViewUrl}
          onOpenChange={(open) => {
            if (!open) setPreviewFile(null);
          }}
          onSaveToPersonal={() => handleSaveToPersonal(previewFile)}
        />
      ) : null}

      {previewFile && isDocumentXlsxFile(previewFile) ? (
        <DialogXlsxPreview
          actions={previewEditAction}
          downloadUrl={previewDownloadUrl}
          filename={previewFile.filename}
          isOpen={previewOpen}
          url={previewViewUrl}
          onOpenChange={(open) => {
            if (!open) setPreviewFile(null);
          }}
          onSaveToPersonal={() => handleSaveToPersonal(previewFile)}
        />
      ) : null}

      {previewFile && isDocumentPptxFile(previewFile) ? (
        <DialogPptxPreview
          actions={previewEditAction}
          downloadUrl={previewDownloadUrl}
          filename={previewFile.filename}
          isOpen={previewOpen}
          url={previewViewUrl}
          onOpenChange={(open) => {
            if (!open) setPreviewFile(null);
          }}
          onSaveToPersonal={() => handleSaveToPersonal(previewFile)}
        />
      ) : null}

      <ContextMenu
        actions={activeMenuActions}
        anchorRect={activeMenu?.source === 'button' ? activeMenu.anchorRect : null}
        isOpen={activeMenu !== null && activeMenuFile !== null}
        position={activeMenu?.source === 'context' ? activeMenu.position : null}
        subtitle={activeMenuFile ? formatFileMenuSubtitle(activeMenuFile) : undefined}
        title={activeMenuFile?.filename}
        onClose={closeActiveMenu}
      />
    </div>
  );
}
