'use client';

import { ArrowDownToLine, Eye } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import { useCallback, useMemo, useState } from 'react';

import { DialogFilesPreviewer, type PreviewFileItem } from '@/components/DialogFilesPreviewer';
import {
  getExtensionBadgeClass,
  getFileExtension,
  resolveDocumentFilePreviewKind,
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
  const [previewFileId, setPreviewFileId] = useState<number | null>(null);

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

  const activePreviewIndex =
    previewFileId != null ? files.findIndex((file) => file.id === previewFileId) : -1;
  const previewItems = useMemo<PreviewFileItem[]>(
    () =>
      files.map((file) => ({
        id: file.id,
        kind: resolveDocumentFilePreviewKind(fileKind(file)),
        filename: file.originalName,
        url: file.url,
        downloadUrl: `${file.url}?download=1`,
      })),
    [files],
  );

  if (files.length === 0) {
    return <p className="text-muted text-sm">Приложений нет.</p>;
  }

  return (
    <>
      <ul className="border-border bg-default flex flex-col gap-1 rounded-xl border p-2">
        {files.map((file) => {
          const ext = getFileExtension(file.originalName) || 'file';
          const isDownloading = downloadingId === file.id;

          return (
            <li key={file.id}>
              <div className="hover:bg-default/60 flex items-center gap-3 rounded-xl px-1.5 py-2 transition-colors">
                <Button
                  className="h-auto min-h-0 min-w-0 flex-1 justify-start gap-3 px-1 py-0"
                  isDisabled={isDownloading}
                  variant="ghost"
                  onPress={() => setPreviewFileId(file.id)}
                >
                  <span
                    className={`flex size-11 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold text-white uppercase ${getExtensionBadgeClass(file.originalName)}`}
                  >
                    {ext.slice(0, 4)}
                  </span>
                  <span className="min-w-0 flex-1 text-left">
                    <span className="text-foreground block truncate text-sm font-medium underline-offset-2 hover:underline">
                      {file.originalName}
                    </span>
                    <span className="text-muted block truncate text-xs">
                      {file.sizeLabel || '—'}
                    </span>
                  </span>
                </Button>
                <div className="flex shrink-0 items-center gap-0.5">
                  <Button
                    isIconOnly
                    aria-label={`Просмотр ${file.originalName}`}
                    isDisabled={isDownloading}
                    size="sm"
                    variant="ghost"
                    onPress={() => setPreviewFileId(file.id)}
                  >
                    <Eye className="size-3.5" />
                  </Button>
                  <Button
                    isIconOnly
                    aria-label={`Сохранить ${file.originalName}`}
                    isDisabled={isDownloading}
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

      {activePreviewIndex >= 0 ? (
        <DialogFilesPreviewer
          activeIndex={activePreviewIndex}
          files={previewItems}
          isOpen
          onActiveIndexChange={(nextIndex) => {
            const next = files[nextIndex];
            if (next) setPreviewFileId(next.id);
          }}
          onOpenChange={(open) => {
            if (!open) setPreviewFileId(null);
          }}
        />
      ) : null}
    </>
  );
}
