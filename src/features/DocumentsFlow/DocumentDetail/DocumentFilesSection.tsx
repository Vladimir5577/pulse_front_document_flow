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
  Pencil,
  Plus,
  SealCheck,
  Text,
  TrashBin,
} from '@gravity-ui/icons';
import { Button, Dropdown, Label, Spinner } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { AttachmentAddZone } from '@/components/Attachments/AttachmentAddZone';
import { useConfirm, usePrompt } from '@/components/Dialog';
import { getOversizedAttachmentFiles } from '@/components/Attachments/utils';
import { DialogDocxPreview } from '@/components/DialogDocxPreview';
import { DialogImagePreview } from '@/components/DialogImagePreview';
import { DialogPdfPreview } from '@/components/DialogPdfPreview';
import { DialogXlsxPreview } from '@/components/DialogXlsxPreview';
import { toast } from '@/components/Toast';
import {
  createDocumentBoard,
  deleteDocumentBoard,
  fetchDocumentBoards,
  type DocumentBoardSummary,
} from '@/features/DocumentsFlow/DocumentBoards/boardApi';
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
import { formatFileSize } from '@/lib/utils';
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
  groupDocumentFilesByMonth,
  isDocumentDocxFile,
  isDocumentImageFile,
  isDocumentPdfFile,
  isDocumentXlsxFile,
  type DocumentIndexedFile,
} from './documentFilesIndex';
import { DocumentFileSignDialog } from './DocumentFileSignDialog';
import { formatDateTime } from './documentDetailUtils';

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
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [previewFile, setPreviewFile] = useState<DocumentIndexedFile | null>(null);
  const [boards, setBoards] = useState<DocumentBoardSummary[]>([]);
  const [signFile, setSignFile] = useState<DocumentIndexedFile | null>(null);
  const [convertingId, setConvertingId] = useState<number | null>(null);

  const loadBoards = useCallback(async () => {
    const next = await fetchDocumentBoards(documentId);
    setBoards(next);
  }, [documentId]);

  useEffect(() => {
    let cancelled = false;
    void fetchDocumentBoards(documentId)
      .then((next) => {
        if (!cancelled) setBoards(next);
      })
      .catch(() => {
        if (!cancelled) setBoards([]);
      });
    return () => {
      cancelled = true;
    };
  }, [documentId]);

  const groups = useMemo(
    () => groupDocumentFilesByMonth(buildDocumentFilesIndex(files, comments)),
    [comments, files],
  );
  const totalCount = groups.reduce((sum, group) => sum + group.files.length, 0);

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

  const handleCreateBoard = useCallback(async () => {
    if (!canEdit || direction !== 'outgoing') return;
    setIsBusy(true);
    try {
      const created = await createDocumentBoard({ documentId, title: 'Схема' });
      router.push(`/excalidraw-diagrams/${created.id}`);
    } catch {
      // apiFetch показывает toast
    } finally {
      setIsBusy(false);
    }
  }, [canEdit, direction, documentId, router]);

  const handleDeleteBoard = useCallback(
    async (boardId: number) => {
      setDeletingId(boardId);
      try {
        await deleteDocumentBoard(boardId);
        await loadBoards();
        toast.success('Схема удалена');
      } finally {
        setDeletingId(null);
      }
    },
    [loadBoards],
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
        const target =
          previewFile.source === 'comment'
            ? documentCommentFileEditPath(documentId, previewFile.id, direction)
            : `/document-out/${documentId}/files/${previewFile.id}/edit`;
        setPreviewFile(null);
        router.push(target);
      }}
    >
      <Pencil className="size-4" />
      Редактировать
    </Button>
  ) : undefined;

  return (
    <div className="flex flex-col gap-4">
      {boards.length > 0 ? (
        <ul className="border-border bg-default flex flex-col rounded-xl border">
          {boards.map((board) => (
            <li key={board.id} className="border-border flex items-center gap-2 border-b px-3 py-2 last:border-b-0">
              <button
                className="min-w-0 flex-1 truncate text-left text-sm"
                type="button"
                onClick={() => router.push(`/excalidraw-diagrams/${board.id}`)}
              >
                {board.title}
              </button>
              {board.canManage ? (
                <Button
                  isIconOnly
                  aria-label="Удалить схему"
                  isDisabled={deletingId === board.id}
                  size="sm"
                  variant="ghost"
                  onPress={() => void handleDeleteBoard(board.id)}
                >
                  {deletingId === board.id ? <Spinner size="sm" color="accent" /> : <TrashBin className="size-3.5" />}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {totalCount > 0 ? (
        <div className="border-border bg-default flex flex-col gap-4 rounded-xl border p-2">
          {groups.map((group) => (
            <section key={group.key} className="flex flex-col gap-1">
              <h3 className="text-muted px-1 text-xs font-medium tracking-wide uppercase">
                {group.label}
              </h3>
              <ul className="flex flex-col">
                {group.files.map((file) => {
                  const ext = getFileExtension(file.filename) || 'file';
                  const isDownloading = downloadingKey === file.key;
                  const isDeleting = deletingId === file.id && file.source === 'document';
                  const isConverting = convertingId === file.id && file.source === 'document';
                  const isRenaming = renamingKey === file.key;
                  const actionsDisabled = isBusy || isDownloading || isDeleting || isConverting || isRenaming;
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
                      <div className="hover:bg-default/60 flex items-center gap-3 rounded-xl px-1.5 py-2 transition-colors">
                        <Button
                          className="h-auto min-h-0 min-w-0 flex-1 justify-start gap-3 px-1 py-0"
                          isDisabled={actionsDisabled}
                          variant="ghost"
                          onPress={() => handleOpenRow(file)}
                        >
                          <span
                            className={`flex size-11 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold text-white uppercase ${getExtensionBadgeClass(file.filename)}`}
                          >
                            {ext.slice(0, 4)}
                          </span>
                          <span className="min-w-0 flex-1 text-left">
                            <span
                              className={`text-foreground block truncate text-sm font-medium${canPreview ? ' underline-offset-2 hover:underline' : ''}`}
                            >
                              {file.filename}
                            </span>
                            <span className="text-muted block truncate text-xs">
                              {meta || '—'}
                              {file.source === 'comment'
                                ? ` · из обсуждения${file.authorName ? ` · ${file.authorName}` : ''}`
                                : ''}
                            </span>
                            {file.signers && file.signers.length > 0 ? (
                              <span className="text-muted block truncate text-xs">
                                Подписали: {file.signers.join(', ')}
                              </span>
                            ) : null}
                          </span>
                        </Button>
                        <Dropdown>
                          <Button
                            isIconOnly
                            aria-label={`Действия с файлом «${file.filename}»`}
                            isDisabled={actionsDisabled}
                            size="sm"
                            variant="ghost"
                          >
                            {isDownloading || isDeleting || isConverting || isRenaming ? (
                              <Spinner size="sm" color="accent" />
                            ) : (
                              <EllipsisVertical className="size-4" />
                            )}
                          </Button>
                          <Dropdown.Popover placement="bottom end" className="min-w-[260px]">
                            <Dropdown.Menu
                              aria-label={`Действия с файлом «${file.filename}»`}
                              onAction={(key) => {
                                if (key === 'edit') {
                                  router.push(
                                    file.source === 'comment'
                                      ? documentCommentFileEditPath(documentId, file.id, direction)
                                      : `/document-out/${documentId}/files/${file.id}/edit`,
                                  );
                                }
                                if (key === 'rename') void handleRename(file);
                                if (key === 'sign') setSignFile(file);
                                if (key === 'pdf') void handleConvertToPdf(file);
                                if (key === 'preview') setPreviewFile(file);
                                if (key === 'download') void handleDownload(file);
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
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      ) : boards.length === 0 ? (
        <p className="text-muted text-sm">Файлов и схем пока нет</p>
      ) : null}

      {canEdit ? (
        <div className="border-border bg-default flex flex-col gap-2 rounded-xl border p-3">
          <div className="flex items-center justify-between gap-2">
            <Label>Прикрепить к документу</Label>
            {direction === 'outgoing' ? (
              <div className="flex items-center gap-1">
                {officeTemplate ? (
                  <Button
                    isDisabled={isBusy}
                    size="sm"
                    variant="ghost"
                    onPress={() => void handleCreateInEditor('docx', officeTemplate)}
                  >
                    <Plus className="size-4" />
                    Из шаблона
                  </Button>
                ) : null}
                <Dropdown>
                  <Button isDisabled={isBusy} size="sm" variant="ghost">
                    <Plus className="size-4" />
                    Создать
                  </Button>
                  <Dropdown.Popover className="min-w-[240px]">
                    <Dropdown.Menu
                      aria-label="Формат файла"
                      onAction={(key) => {
                        if (key === 'docx' || key === 'xlsx' || key === 'pptx' || key === 'pdf') {
                          void handleCreateInEditor(key);
                        }
                        if (key === 'board') void handleCreateBoard();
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
                      <Dropdown.Item id="board" textValue="Схема">
                        <Label>Схема</Label>
                      </Dropdown.Item>
                    </Dropdown.Menu>
                  </Dropdown.Popover>
                </Dropdown>
              </div>
            ) : null}
          </div>
          <AttachmentAddZone
            disabled={isBusy}
            isUploading={isBusy}
            onAttachmentAdd={handleAttachmentAdd}
          />
          <p className="text-muted text-xs">
            PDF, DOC, DOCX, XLSX, PPTX, JPEG, PNG, WEBP — до 10 МБ. Файлы обсуждения добавляйте в чате на
            вкладке «Основное».
          </p>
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
    </div>
  );
}
