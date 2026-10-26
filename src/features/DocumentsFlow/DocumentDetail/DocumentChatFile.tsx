'use client';

import { ArrowDownToLine, Eye, File as FileIcon, Printer } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import { useState } from 'react';

import { DialogDocxPreview } from '@/components/DialogDocxPreview';
import { DialogImagePreview } from '@/components/DialogImagePreview';
import { DialogPdfPreview } from '@/components/DialogPdfPreview';
import { DialogXlsxPreview } from '@/components/DialogXlsxPreview';
import {
  documentCommentFileDownloadPath,
  downloadDocumentCommentFile,
} from '@/features/DocumentsFlow/documentCommentUtils';
import { fetchAuthedBlob } from '@/lib/download';
import { isOleCompound } from '@/lib/parsers/oleCfb';
import { parseDocHtml } from '@/lib/parsers/parseDoc';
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
  disabled?: boolean;
};

/** Печать JWT-файла без модалки: окно открываем синхронно, иначе popup blocker. */
async function printAuthedPreviewFile(
  url: string,
  filename: string,
  kind: 'image' | 'pdf' | 'docx',
): Promise<void> {
  const printWindow = window.open('', '_blank');
  if (!printWindow) return;

  printWindow.document.title = filename;
  printWindow.document.body.style.margin = '0';
  printWindow.document.body.textContent = 'Загрузка…';

  try {
    const blob = await fetchAuthedBlob(url);

    if (kind === 'image') {
      const blobUrl = URL.createObjectURL(blob);
      printWindow.document.body.replaceChildren();
      const img = printWindow.document.createElement('img');
      img.src = blobUrl;
      img.alt = filename;
      img.style.cssText =
        'display:block;max-width:100%;max-height:100vh;margin:auto;object-fit:contain';
      img.onload = () => {
        printWindow.focus();
        printWindow.print();
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
      };
      printWindow.document.body.appendChild(img);
      return;
    }

    if (kind === 'pdf') {
      const pdfBlob =
        blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(pdfBlob);
      printWindow.document.body.replaceChildren();
      const iframe = printWindow.document.createElement('iframe');
      iframe.src = blobUrl;
      iframe.style.cssText = 'border:0;width:100%;height:100vh';
      iframe.onload = () => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
      };
      printWindow.document.body.appendChild(iframe);
      return;
    }

    const body = printWindow.document.createElement('div');
    const style = printWindow.document.createElement('div');
    printWindow.document.body.replaceChildren(style, body);
    const header = new Uint8Array(await blob.slice(0, 8).arrayBuffer());
    if (isOleCompound(header)) {
      body.innerHTML = await parseDocHtml(blob, filename);
    } else {
      const { renderAsync } = await import('docx-preview');
      await renderAsync(blob, body, style, {
        inWrapper: true,
        breakPages: true,
        ignoreLastRenderedPageBreak: false,
      });
    }
    printWindow.focus();
    printWindow.print();
  } catch {
    printWindow.document.body.textContent = 'Не удалось загрузить файл для печати';
  }
}

export function DocumentChatFile({ documentId, file, disabled = false }: DocumentChatFileProps) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  const isImage = isDocumentImageFile(file);
  const isPdf = isDocumentPdfFile(file);
  const isDocx = isDocumentDocxFile(file);
  const isXlsx = isDocumentXlsxFile(file);
  const canPreview = canPreviewDocumentFile(file);
  const canPrint = isImage || isPdf || isDocx;
  const busy = disabled || isDownloading || isPrinting;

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

  const handlePrint = async () => {
    const kind = isImage ? 'image' : isPdf ? 'pdf' : isDocx ? 'docx' : null;
    if (!kind) return;

    setIsPrinting(true);
    try {
      await printAuthedPreviewFile(viewUrl, file.filename, kind);
    } finally {
      setIsPrinting(false);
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
          {canPrint ? (
            <Button
              className="h-7 min-h-7 px-2"
              isDisabled={busy}
              size="sm"
              variant="ghost"
              onPress={() => void handlePrint()}
            >
              {isPrinting ? (
                <Spinner size="sm" color="current" />
              ) : (
                <Printer className="size-3.5" />
              )}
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

      {isXlsx ? (
        <DialogXlsxPreview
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
