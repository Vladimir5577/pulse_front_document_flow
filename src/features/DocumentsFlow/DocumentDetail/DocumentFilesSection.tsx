'use client';

import {
  ArrowDownToLine,
  EllipsisVertical,
  Eye,
  FileArrowRight,
  FileLetterP,
  FileLetterW,
  FileLetterX,
  FileText,
  FolderPlus,
  Pencil,
  Plus,
  SealCheck,
  Text,
  TrashBin,
} from '@gravity-ui/icons';
import { Button, Dropdown, Label, Spinner } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react';

import { AttachmentAddZone } from '@/components/Attachments/AttachmentAddZone';
import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm, usePrompt } from '@/components/Dialog';
import { getOversizedAttachmentFiles } from '@/components/Attachments/utils';
import { DialogDocxPreview } from '@/components/DialogDocxPreview';
import { DialogImagePreview } from '@/components/DialogImagePreview';
import { DialogPdfPreview } from '@/components/DialogPdfPreview';
import { DialogXlsxPreview } from '@/components/DialogXlsxPreview';
import { toast } from '@/components/Toast';
import { saveUrlToPersonalFileGroup } from '@/features/FileGroups/api';
import {
  convertAttachmentToPdf,
  deleteOutgoingDocumentAttachment,
  downloadOutgoingDocumentAttachment,
  outgoingAttachmentDownloadPath,
  renameOutgoingDocumentAttachment,
} from '@/features/DocumentsFlow/documentAttachmentUtils';
import {
  documentCommentFileDownloadPath,
  documentCommentFileEditPath,
  downloadDocumentCommentFile,
  renameDocumentCommentFile,
} from '@/features/DocumentsFlow/documentCommentUtils';
import { DocumentRowContextMenu } from '@/features/DocumentsFlow/DocumentsFlowRowPrototype';
import { cn, formatFileSize } from '@/lib/utils';
import { useAppDispatch } from '@/redux/hooks';
import {
  createOutgoingOfficeFile,
  uploadOutgoingDocumentAttachments,
} from '@/redux/documentsFlow/documentsFlowThunkAttachments';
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
  isDocumentXlsxFile,
  type DocumentIndexedFile,
} from './documentFilesIndex';
import { buildDocumentFileContextMenuActions } from './buildDocumentFileContextMenu';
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
  const [contextMenu, setContextMenu] = useState<{
    fileKey: string;
    position: { x: number; y: number };
  } | null>(null);

  const indexedFiles = useMemo(
    () => buildDocumentFilesIndex(files, comments),
    [comments, files],
  );
  const groups = useMemo(() => groupDocumentFilesBySource(indexedFiles), [indexedFiles]);
  const totalCount = indexedFiles.length;
  const hasOpenModal = previewFile != null || signFile != null;

  useEffect(() => {
    if (hasOpenModal) {
      setContextMenu(null);
    }
  }, [hasOpenModal]);

  useEffect(() => {
    setContextMenu(null);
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
        const renamed = await renameOutgoingDocumentAttachment(documentId, item.id, filename);
        finalFilename = renamed.filename;
      } else {
        await renameDocumentCommentFile(documentId, item.id, filename);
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
      await deleteOutgoingDocumentAttachment(documentId, item.id);
      await refreshFiles();
      toast.success('Файл удалён');
    } finally {
      setDeletingId(null);
    }
  };

  const handleConvertToPdf = async (item: DocumentIndexedFile) => {
    setConvertingId(item.id);
    try {
      await convertAttachmentToPdf(documentId, item.id);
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
    setContextMenu({
      fileKey: item.key,
      position: { x: event.clientX, y: event.clientY },
    });
  };

  const closeContextMenu = useCallback(() => {
    setContextMenu(null);
  }, []);

  const contextTargetFile = contextMenu
    ? (indexedFiles.find((item) => item.key === contextMenu.fileKey) ?? null)
    : null;

  const contextMenuActions = (() => {
    if (!contextTargetFile) return [];
    const ext = getFileExtension(contextTargetFile.filename) || 'file';
    const isDownloading = downloadingKey === contextTargetFile.key;
    const isSavingPersonal = savingPersonalKey === contextTargetFile.key;
    const isDeleting = deletingId === contextTargetFile.id && contextTargetFile.source === 'document';
    const isConverting =
      convertingId === contextTargetFile.id && contextTargetFile.source === 'document';
    const isRenaming = renamingKey === contextTargetFile.key;
    const disabled = isBusy || isDownloading || isSavingPersonal || isDeleting || isConverting || isRenaming;
    const isOffice = ext === 'docx' || ext === 'xlsx' || ext === 'pptx' || ext === 'pdf';
    const canOpenEditor =
      isOffice &&
      (contextTargetFile.source === 'comment'
        ? contextTargetFile.canEdit === true
        : canEditOffice);

    return buildDocumentFileContextMenuActions({
      filename: contextTargetFile.filename,
      canPreview: canPreviewDocumentFile(contextTargetFile),
      canOpenEditor,
      editorUrl: canOpenEditor ? fileEditorPath(contextTargetFile) : null,
      canRename: canOpenEditor,
      canSignPdf: contextTargetFile.source === 'document' && ext === 'pdf',
      canConvertToPdf: canEdit && contextTargetFile.source === 'document' && ext === 'docx',
      canDelete: canEdit && contextTargetFile.source === 'document',
      disabled,
      onPreview: () => setPreviewFile(contextTargetFile),
      onEdit: () => openFileEditor(contextTargetFile),
      onDownload: () => void handleDownload(contextTargetFile),
      onSaveToPersonal: () => void handleSaveToPersonal(contextTargetFile),
      onSignPdf: () => setSignFile(contextTargetFile),
      onConvertToPdf: () => void handleConvertToPdf(contextTargetFile),
      onRename: () => void handleRename(contextTargetFile),
      onDelete: () => void handleDeleteDocumentFile(contextTargetFile),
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
                Из шаблона
              </Button>
            ) : null}
            <Dropdown>
              <Button isDisabled={isBusy} size="sm" variant="secondary">
                <Plus className="size-4" />
                Создать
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

                    return (
                      <li key={file.key}>
                        <div
                          className={cn(
                            'hover:bg-default flex items-center gap-2 rounded-xl px-2 py-1.5 transition-colors',
                            contextMenu?.fileKey === file.key &&
                              'bg-accent/10 ring-accent/50 ring-1 ring-inset',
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
                            {canOpenEditor ? (
                              <ButtonIcon
                                isDisabled={actionsDisabled}
                                label="Редактировать"
                                size="sm"
                                variant="ghost"
                                onPress={() => openFileEditor(file)}
                              >
                                <Pencil className="text-muted size-4" />
                              </ButtonIcon>
                            ) : null}
                            <ButtonIcon
                              isDisabled={actionsDisabled}
                              label="Скачать"
                              size="sm"
                              variant="ghost"
                              onPress={() => void handleDownload(file)}
                            >
                              {isDownloading ? (
                                <Spinner size="sm" color="accent" />
                              ) : (
                                <ArrowDownToLine className="text-muted size-4" />
                              )}
                            </ButtonIcon>
                            <Dropdown>
                              <Button
                                isIconOnly
                                aria-label={`Действия с файлом «${file.filename}»`}
                                isDisabled={actionsDisabled}
                                size="sm"
                                variant="ghost"
                              >
                                {isMenuBusy ? (
                                  <Spinner size="sm" color="accent" />
                                ) : (
                                  <EllipsisVertical className="size-4" />
                                )}
                              </Button>
                              <Dropdown.Popover placement="bottom end" className="min-w-[260px]">
                                <Dropdown.Menu
                                  aria-label={`Действия с файлом «${file.filename}»`}
                                  onAction={(key) => {
                                    if (key === 'edit') openFileEditor(file);
                                    if (key === 'rename') void handleRename(file);
                                    if (key === 'sign') setSignFile(file);
                                    if (key === 'pdf') void handleConvertToPdf(file);
                                    if (key === 'preview') setPreviewFile(file);
                                    if (key === 'download') void handleDownload(file);
                                    if (key === 'save-personal') void handleSaveToPersonal(file);
                                    if (key === 'delete') void handleDeleteDocumentFile(file);
                                  }}
                                >
                                  {canOpenEditor ? (
                                    <Dropdown.Item id="edit" textValue="Редактировать">
                                      <Pencil className="text-muted size-4 shrink-0" />
                                      <Label>Редактировать</Label>
                                    </Dropdown.Item>
                                  ) : null}
                                  {canOpenEditor ? (
                                    <Dropdown.Item id="rename" textValue="Переименовать">
                                      <Text className="text-muted size-4 shrink-0" />
                                      <Label>Переименовать</Label>
                                    </Dropdown.Item>
                                  ) : null}
                                  {file.source === 'document' && ext === 'pdf' ? (
                                    <Dropdown.Item id="sign" textValue="Подписать и скачать с подписями">
                                      <SealCheck className="text-muted size-4 shrink-0" />
                                      <Label>Подписать и скачать с подписями</Label>
                                    </Dropdown.Item>
                                  ) : null}
                                  {canEdit && file.source === 'document' && ext === 'docx' ? (
                                    <Dropdown.Item id="pdf" textValue="Конвертировать для подписи в PDF">
                                      <FileArrowRight className="text-muted size-4 shrink-0" />
                                      <Label>Конвертировать для подписи в PDF</Label>
                                    </Dropdown.Item>
                                  ) : null}
                                  {canPreview ? (
                                    <Dropdown.Item id="preview" textValue="Просмотреть">
                                      <Eye className="text-muted size-4 shrink-0" />
                                      <Label>Просмотреть</Label>
                                    </Dropdown.Item>
                                  ) : null}
                                  <Dropdown.Item id="download" textValue="Скачать">
                                    <ArrowDownToLine className="text-muted size-4 shrink-0" />
                                    <Label>Скачать</Label>
                                  </Dropdown.Item>
                                  <Dropdown.Item id="save-personal" textValue="Сохранить в Мои файлы">
                                    <FolderPlus className="text-muted size-4 shrink-0" />
                                    <Label>Сохранить в Мои файлы</Label>
                                  </Dropdown.Item>
                                  {canEdit && file.source === 'document' ? (
                                    <Dropdown.Item id="delete" textValue="Удалить" variant="danger">
                                      <TrashBin className="text-danger size-4 shrink-0" />
                                      <Label>Удалить</Label>
                                    </Dropdown.Item>
                                  ) : null}
                                </Dropdown.Menu>
                              </Dropdown.Popover>
                            </Dropdown>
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
        />
      ) : null}

      {previewFile && isDocumentPdfFile(previewFile) ? (
        <DialogPdfPreview
          actions={previewEditAction}
          downloadUrl={previewDownloadUrl}
          filename={previewFile.filename}
          isOpen={previewOpen}
          url={previewViewUrl}
          onOpenChange={(open) => {
            if (!open) setPreviewFile(null);
          }}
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
        />
      ) : null}

      <DocumentRowContextMenu
        actions={contextMenuActions}
        isOpen={contextMenu !== null && contextTargetFile !== null}
        position={contextMenu?.position ?? null}
        title={contextTargetFile?.filename}
        onClose={closeContextMenu}
      />
    </div>
  );
}
