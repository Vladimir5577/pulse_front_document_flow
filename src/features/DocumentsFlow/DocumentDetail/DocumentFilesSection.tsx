'use client';

import { ArrowDownToLine, Eye, File as FileIcon, TrashBin } from '@gravity-ui/icons';
import { Button, Label, Spinner } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { AttachmentAddZone } from '@/components/Attachments/AttachmentAddZone';
import { getOversizedAttachmentFiles } from '@/components/Attachments/utils';
import { toast } from '@/components/Toast';
import {
  deleteOutgoingDocumentAttachment,
  downloadOutgoingDocumentAttachment,
  fetchOutgoingDocumentAttachmentObjectUrl,
  getAttachmentPreviewKind,
} from '@/features/DocumentsFlow/documentAttachmentUtils';
import {
  DocumentFilePreviewModal,
  type DocumentFilePreview,
} from './DocumentFilePreviewModal';
import { formatFileSize } from '@/lib/utils';
import { useAppDispatch } from '@/redux/hooks';
import { uploadOutgoingDocumentAttachments } from '@/redux/documentsFlow/documentsFlowThunkAttachments';
import {
  fetchIncomingDocument,
  fetchOutgoingDocument,
} from '@/redux/documentsFlow/documentsFlowThunk';
import type { DocumentAttachmentDto } from '@/types/features/documentsFlow';

type DocumentFilesSectionProps = {
  documentId: number;
  files: DocumentAttachmentDto[];
  canEdit?: boolean;
  direction?: 'outgoing' | 'incoming';
};

export function DocumentFilesSection({
  documentId,
  files,
  canEdit = false,
  direction = 'outgoing',
}: DocumentFilesSectionProps) {
  const dispatch = useAppDispatch();
  const [isBusy, setIsBusy] = useState(false);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [previewingId, setPreviewingId] = useState<number | null>(null);
  const [preview, setPreview] = useState<DocumentFilePreview | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const closePreview = useCallback(() => {
    setPreview(null);
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  }, []);

  useEffect(() => closePreview, [closePreview]);

  const refreshFiles = useCallback(async () => {
    if (direction === 'incoming') {
      await dispatch(fetchIncomingDocument(documentId));
      return;
    }

    await dispatch(fetchOutgoingDocument(documentId));
  }, [direction, dispatch, documentId]);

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

  const handleDownload = async (attachment: DocumentAttachmentDto) => {
    setDownloadingId(attachment.id);
    try {
      await downloadOutgoingDocumentAttachment(documentId, attachment);
    } finally {
      setDownloadingId(null);
    }
  };

  const handlePreview = async (attachment: DocumentAttachmentDto) => {
    const kind = getAttachmentPreviewKind(attachment);
    if (!kind) return;

    setPreviewingId(attachment.id);
    try {
      const url = await fetchOutgoingDocumentAttachmentObjectUrl(documentId, attachment);
      closePreview();
      previewUrlRef.current = url;
      setPreview({ filename: attachment.filename, kind, url });
    } catch {
      toast.error('Не удалось открыть файл');
    } finally {
      setPreviewingId(null);
    }
  };

  const handleDelete = async (attachment: DocumentAttachmentDto) => {
    if (!canEdit) return;

    setDeletingId(attachment.id);
    try {
      await deleteOutgoingDocumentAttachment(documentId, attachment.id);
      await refreshFiles();
      toast.success('Файл удалён');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Widget className="w-full">
      <Widget.Header>
        <Widget.Title>Файлы</Widget.Title>
      </Widget.Header>
      <Widget.Content className="flex flex-col gap-3 !overflow-visible">
        {files.length > 0 ? (
          <ul className="border-border flex flex-col gap-1 rounded-xl border p-2">
            {files.map((file) => {
              const isDownloading = downloadingId === file.id;
              const isDeleting = deletingId === file.id;
              const isPreviewing = previewingId === file.id;
              const actionsDisabled = isBusy || isDownloading || isDeleting || isPreviewing;
              const previewKind = getAttachmentPreviewKind(file);

              return (
                <li
                  key={file.id}
                  className="flex items-center justify-between gap-2 rounded-lg px-2 py-1"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <FileIcon className="text-muted size-4 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-foreground truncate text-sm">{file.filename}</p>
                      {file.size != null ? (
                        <p className="text-muted text-xs">{formatFileSize(file.size)}</p>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {previewKind ? (
                      <Button
                        isIconOnly
                        aria-label={`Просмотреть ${file.filename}`}
                        isDisabled={actionsDisabled}
                        size="sm"
                        variant="ghost"
                        onPress={() => void handlePreview(file)}
                      >
                        {isPreviewing ? (
                          <Spinner size="sm" color="accent" />
                        ) : (
                          <Eye className="size-3" />
                        )}
                      </Button>
                    ) : null}
                    <Button
                      isIconOnly
                      aria-label={`Скачать ${file.filename}`}
                      isDisabled={actionsDisabled}
                      size="sm"
                      variant="ghost"
                      onPress={() => void handleDownload(file)}
                    >
                      {isDownloading ? <Spinner size="sm" color="accent" /> : <ArrowDownToLine className="size-3" />}
                    </Button>
                    {canEdit ? (
                      <Button
                        isIconOnly
                        aria-label={`Удалить ${file.filename}`}
                        isDisabled={actionsDisabled}
                        size="sm"
                        variant="ghost"
                        onPress={() => void handleDelete(file)}
                      >
                        {isDeleting ? <Spinner size="sm" color="accent" /> : <TrashBin className="size-3" />}
                      </Button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-muted text-sm">К документу не прикреплены файлы</p>
        )}

        {canEdit ? (
          <div className="flex flex-col gap-2">
            <Label>Добавить файлы</Label>
            <AttachmentAddZone
              disabled={isBusy}
              isUploading={isBusy}
              onAttachmentAdd={handleAttachmentAdd}
            />
            <p className="text-muted text-xs">PDF, DOC, DOCX, JPEG, PNG, WEBP — до 10 МБ</p>
          </div>
        ) : null}

        <DocumentFilePreviewModal preview={preview} onClose={closePreview} />
      </Widget.Content>
    </Widget>
  );
}
