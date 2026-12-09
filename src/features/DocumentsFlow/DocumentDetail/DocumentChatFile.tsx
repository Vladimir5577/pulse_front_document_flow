'use client';

import { ArrowDownToLine, Eye, File as FileIcon, FolderPlus, Pencil } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { DialogDocxPreview } from '@/components/DialogDocxPreview';
import { DialogImagePreview } from '@/components/DialogImagePreview';
import { DialogPdfPreview } from '@/components/DialogPdfPreview';
import { DialogXlsxPreview } from '@/components/DialogXlsxPreview';
import {
  documentCommentFileDownloadPath,
  documentCommentFileEditPath,
  downloadDocumentCommentFile,
} from '@/features/DocumentsFlow/documentCommentUtils';
import { saveUrlToPersonalFileGroup } from '@/features/FileGroups/api';
import { formatFileSize } from '@/lib/utils';
import type { DocumentCommentFileDto } from '@/types/features/documentsFlow';

import {
  canPreviewDocumentFile,
  isDocumentDocxFile,
  isDocumentImageFile,
  isDocumentPdfFile,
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

  const isImage = isDocumentImageFile(file);
  const isPdf = isDocumentPdfFile(file);
  const isDocx = isDocumentDocxFile(file);
  const isXlsx = isDocumentXlsxFile(file);
  const canPreview = canPreviewDocumentFile(file);
  const busy = disabled || isDownloading || isSavingPersonal;

  const viewUrl = documentCommentFileDownloadPath(documentId, file.id, true);
  const downloadUrl = documentCommentFileDownloadPath(documentId, file.id, false);
  const previewEditAction = canEdit && isEditableOfficeFile(file.filename) ? (
    <Button
      size="sm"
      variant="primary"
      onPress={() => {
        setIsPreviewOpen(false);
        router.push(documentCommentFileEditPath(documentId, file.id, direction));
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

  return (
    <>
      <div className="border-border/50 bg-background/55 flex flex-col gap-1.5 rounded-xl border px-2.5 py-2 shadow-sm">
        <div className="flex min-w-0 items-center gap-2">
          <FileIcon className="text-muted size-3.5 shrink-0" />
          <span className="text-foreground min-w-0 flex-1 truncate text-sm">{file.filename}</span>
          {file.size != null ? (
            <span className="text-muted shrink-0 text-xs">{formatFileSize(file.size)}</span>
          ) : null}
          {file.editedAt ? <span className="text-muted shrink-0 text-xs italic">(ред.)</span> : null}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {canEdit && isEditableOfficeFile(file.filename) ? (
            <Button
              className="h-7 min-h-7 px-2"
              isDisabled={busy}
              size="sm"
              variant="ghost"
              onPress={() => router.push(documentCommentFileEditPath(documentId, file.id, direction))}
            >
              <Pencil className="size-3.5" />
              Редактировать
            </Button>
          ) : null}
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
          <Button
            className="h-7 min-h-7 px-2"
            isDisabled={busy}
            size="sm"
            variant="ghost"
            onPress={() => void handleSaveToPersonal()}
          >
            {isSavingPersonal ? (
              <Spinner size="sm" color="current" />
            ) : (
              <FolderPlus className="size-3.5" />
            )}
            В «Мои файлы»
          </Button>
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
          actions={previewEditAction}
          downloadUrl={downloadUrl}
          filename={file.filename}
          isOpen={isPreviewOpen}
          url={viewUrl}
          onOpenChange={setIsPreviewOpen}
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
        />
      ) : null}
    </>
  );
}
