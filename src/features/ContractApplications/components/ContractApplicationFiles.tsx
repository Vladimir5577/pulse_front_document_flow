'use client';

import { ArrowDownToLine, Eye } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import { useCallback, useState } from 'react';

import { DialogDocxPreview } from '@/components/DialogDocxPreview';
import { DialogImagePreview } from '@/components/DialogImagePreview';
import { DialogPdfPreview } from '@/components/DialogPdfPreview';
import { DialogPptxPreview } from '@/components/DialogPptxPreview';
import { DialogXlsxPreview } from '@/components/DialogXlsxPreview';
import {
  canPreviewDocumentFile,
  getExtensionBadgeClass,
  getFileExtension,
  isDocumentDocxFile,
  isDocumentImageFile,
  isDocumentPdfFile,
  isDocumentPptxFile,
  isDocumentXlsxFile,
} from '@/features/DocumentsFlow/DocumentDetail/documentFilesIndex';
import { downloadAuthedFile } from '@/lib/download';
import type { ContractApplicationFile } from '@/types/features/contractApplications';

interface ContractApplicationFilesProps {
  files: ContractApplicationFile[];
}

function fileKind(file: ContractApplicationFile) {
  return { filename: file.originalName, contentType: file.mimeType };
}

export function ContractApplicationFiles({ files }: ContractApplicationFilesProps) {
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [previewFile, setPreviewFile] = useState<ContractApplicationFile | null>(null);

  const handleDownload = useCallback(async (file: ContractApplicationFile) => {
    setDownloadingId(file.id);
    try {
      await downloadAuthedFile(`${file.url}?download=1`, file.originalName);
    } catch {
      // apiFetch toast
    } finally {
      setDownloadingId(null);
    }
  }, []);

  const handleOpenRow = useCallback(
    (file: ContractApplicationFile) => {
      if (canPreviewDocumentFile(fileKind(file))) {
        setPreviewFile(file);
        return;
      }
      void handleDownload(file);
    },
    [handleDownload],
  );

  const previewOpen = previewFile != null;
  const previewKind = previewFile ? fileKind(previewFile) : null;
  const previewViewUrl = previewFile?.url ?? '';
  const previewDownloadUrl = previewFile ? `${previewFile.url}?download=1` : '';

  if (files.length === 0) {
    return <p className="text-muted text-sm">Приложений нет.</p>;
  }

  return (
    <>
      <ul className="border-border bg-default flex flex-col gap-1 rounded-xl border p-2">
        {files.map((file) => {
          const kind = fileKind(file);
          const ext = getFileExtension(file.originalName) || 'file';
          const canPreview = canPreviewDocumentFile(kind);
          const isDownloading = downloadingId === file.id;
          const actionsDisabled = isDownloading;

          return (
            <li key={file.id}>
              <div className="hover:bg-default/60 flex items-center gap-3 rounded-xl px-1.5 py-2 transition-colors">
                <Button
                  className="h-auto min-h-0 min-w-0 flex-1 justify-start gap-3 px-1 py-0"
                  isDisabled={actionsDisabled}
                  variant="ghost"
                  onPress={() => handleOpenRow(file)}
                >
                  <span
                    className={`flex size-11 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold text-white uppercase ${getExtensionBadgeClass(file.originalName)}`}
                  >
                    {ext.slice(0, 4)}
                  </span>
                  <span className="min-w-0 flex-1 text-left">
                    <span
                      className={`text-foreground block truncate text-sm font-medium${canPreview ? ' underline-offset-2 hover:underline' : ''}`}
                    >
                      {file.originalName}
                    </span>
                    <span className="text-muted block truncate text-xs">
                      {file.sizeLabel || '—'}
                    </span>
                  </span>
                </Button>
                <div className="flex shrink-0 items-center gap-0.5">
                  {canPreview ? (
                    <Button
                      isIconOnly
                      aria-label={`Просмотр ${file.originalName}`}
                      isDisabled={actionsDisabled}
                      size="sm"
                      variant="ghost"
                      onPress={() => setPreviewFile(file)}
                    >
                      <Eye className="size-3.5" />
                    </Button>
                  ) : null}
                  <Button
                    isIconOnly
                    aria-label={`Сохранить ${file.originalName}`}
                    isDisabled={actionsDisabled}
                    size="sm"
                    variant="ghost"
                    onPress={() => void handleDownload(file)}
                  >
                    {isDownloading ? (
                      <Spinner size="sm" color="accent" />
                    ) : (
                      <ArrowDownToLine className="size-3.5" />
                    )}
                  </Button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {previewFile && previewKind && isDocumentImageFile(previewKind) ? (
        <DialogImagePreview
          downloadUrl={previewDownloadUrl}
          filename={previewFile.originalName}
          isOpen={previewOpen}
          url={previewViewUrl}
          onOpenChange={(open) => {
            if (!open) setPreviewFile(null);
          }}
        />
      ) : null}

      {previewFile && previewKind && isDocumentDocxFile(previewKind) ? (
        <DialogDocxPreview
          downloadUrl={previewDownloadUrl}
          filename={previewFile.originalName}
          isOpen={previewOpen}
          url={previewViewUrl}
          onOpenChange={(open) => {
            if (!open) setPreviewFile(null);
          }}
        />
      ) : null}

      {previewFile && previewKind && isDocumentPdfFile(previewKind) ? (
        <DialogPdfPreview
          downloadUrl={previewDownloadUrl}
          filename={previewFile.originalName}
          isOpen={previewOpen}
          url={previewViewUrl}
          onOpenChange={(open) => {
            if (!open) setPreviewFile(null);
          }}
        />
      ) : null}

      {previewFile && previewKind && isDocumentXlsxFile(previewKind) ? (
        <DialogXlsxPreview
          downloadUrl={previewDownloadUrl}
          filename={previewFile.originalName}
          isOpen={previewOpen}
          url={previewViewUrl}
          onOpenChange={(open) => {
            if (!open) setPreviewFile(null);
          }}
        />
      ) : null}

      {previewFile && previewKind && isDocumentPptxFile(previewKind) ? (
        <DialogPptxPreview
          downloadUrl={previewDownloadUrl}
          filename={previewFile.originalName}
          isOpen={previewOpen}
          url={previewViewUrl}
          onOpenChange={(open) => {
            if (!open) setPreviewFile(null);
          }}
        />
      ) : null}
    </>
  );
}
