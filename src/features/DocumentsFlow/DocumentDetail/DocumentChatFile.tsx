'use client';

import { ArrowDownToLine, Eye, File as FileIcon, Printer } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import { useState } from 'react';

import { DialogDocxPreview } from '@/components/DialogDocxPreview';
import { DialogImagePreview } from '@/components/DialogImagePreview';
import { DialogPdfPreview } from '@/components/DialogPdfPreview';
import {
  documentCommentFileDownloadPath,
  downloadDocumentCommentFile,
} from '@/features/DocumentsFlow/documentCommentUtils';
import { formatFileSize } from '@/lib/utils';
import type { DocumentCommentFileDto } from '@/types/features/documentsFlow';

type DocumentChatFileProps = {
  documentId: number;
  file: DocumentCommentFileDto;
  disabled?: boolean;
};

function isImageFile(file: DocumentCommentFileDto): boolean {
  if (file.contentType?.startsWith('image/')) return true;
  const ext = file.filename.split('.').pop()?.toLowerCase() ?? '';
  return ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext);
}

function isPdfFile(file: DocumentCommentFileDto): boolean {
  if (file.contentType === 'application/pdf') return true;
  return file.filename.split('.').pop()?.toLowerCase() === 'pdf';
}

function isDocxFile(file: DocumentCommentFileDto): boolean {
  if (
    file.contentType ===
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return true;
  }
  return file.filename.split('.').pop()?.toLowerCase() === 'docx';
}

export function DocumentChatFile({ documentId, file, disabled = false }: DocumentChatFileProps) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  const isImage = isImageFile(file);
  const isPdf = isPdfFile(file);
  const isDocx = isDocxFile(file);
  const canPreview = isImage || isPdf || isDocx;
  const busy = disabled || isDownloading;

  const viewUrl = documentCommentFileDownloadPath(documentId, file.id, true);
  const downloadUrl = documentCommentFileDownloadPath(documentId, file.id, false);

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      await downloadDocumentCommentFile(documentId, file);
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <>
      <div className="border-border/60 bg-background/40 flex flex-col gap-1.5 rounded-lg border px-2 py-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <FileIcon className="text-muted size-3.5 shrink-0" />
          <span className="text-foreground min-w-0 flex-1 truncate text-sm">{file.filename}</span>
          {file.size != null ? (
            <span className="text-muted shrink-0 text-xs">{formatFileSize(file.size)}</span>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {canPreview ? (
            <Button
              className="h-7 min-h-7 px-2"
              isDisabled={busy}
              size="sm"
              variant="ghost"
              onPress={() => setIsPreviewOpen(true)}
            >
              <Eye className="size-3.5" />
              Просмотр
            </Button>
          ) : null}
          <Button
            className="h-7 min-h-7 px-2"
            isDisabled={busy}
            size="sm"
            variant="ghost"
            onPress={() => void handleDownload()}
          >
            {isDownloading ? (
              <Spinner size="sm" color="current" />
            ) : (
              <ArrowDownToLine className="size-3.5" />
            )}
            Сохранить
          </Button>
          {canPreview ? (
            <Button
              className="h-7 min-h-7 px-2"
              isDisabled={busy}
              size="sm"
              variant="ghost"
              onPress={() => setIsPreviewOpen(true)}
            >
              <Printer className="size-3.5" />
              Печать
            </Button>
          ) : null}
        </div>
      </div>

      {isImage ? (
        <DialogImagePreview
          downloadUrl={downloadUrl}
          filename={file.filename}
          isOpen={isPreviewOpen}
          url={viewUrl}
          onOpenChange={setIsPreviewOpen}
        />
      ) : null}

      {isDocx ? (
        <DialogDocxPreview
          downloadUrl={downloadUrl}
          filename={file.filename}
          isOpen={isPreviewOpen}
          url={viewUrl}
          onOpenChange={setIsPreviewOpen}
        />
      ) : null}

      {isPdf ? (
        <DialogPdfPreview
          downloadUrl={downloadUrl}
          filename={file.filename}
          isOpen={isPreviewOpen}
          url={viewUrl}
          onOpenChange={setIsPreviewOpen}
        />
      ) : null}
    </>
  );
}
