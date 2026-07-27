'use client';

import { ArrowDownToLine, Eye, File } from '@gravity-ui/icons';
import { Button, Tabs } from '@heroui/react';
import { useCallback, useState } from 'react';

import { DialogImagePreview } from '@/components/DialogImagePreview';
import { DialogPdfPreview } from '@/components/DialogPdfPreview';
import { toast } from '@/components/Toast';
import { downloadAuthedFile, fetchAuthedBlob } from '@/lib/download';
import type { ContractApplicationFile } from '@/types/features/contractApplications';

type FilesTabProps = {
  files: ContractApplicationFile[];
};

function isImageFile(file: ContractApplicationFile): boolean {
  if (file.mimeType.startsWith('image/')) return true;
  const ext = file.originalName.split('.').pop()?.toLowerCase() ?? '';
  return ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext);
}

function isPdfFile(file: ContractApplicationFile): boolean {
  if (file.mimeType === 'application/pdf') return true;
  return file.originalName.split('.').pop()?.toLowerCase() === 'pdf';
}

async function openFileInNewTab(url: string): Promise<void> {
  const blob = await fetchAuthedBlob(url);
  const objectUrl = URL.createObjectURL(blob);
  window.open(objectUrl, '_blank', 'noopener,noreferrer');
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
}

export function FilesTab({ files }: FilesTabProps) {
  const [fileBusyId, setFileBusyId] = useState<number | null>(null);
  const [previewFile, setPreviewFile] = useState<ContractApplicationFile | null>(null);

  const handleOpenFile = useCallback(async (file: ContractApplicationFile) => {
    if (isImageFile(file) || isPdfFile(file)) {
      setPreviewFile(file);
      return;
    }

    setFileBusyId(file.id);
    try {
      await openFileInNewTab(file.url);
    } catch {
      toast.error('Не удалось открыть файл');
    } finally {
      setFileBusyId(null);
    }
  }, []);

  const handleDownloadFile = useCallback(
    async (url: string, name: string, id: number) => {
      setFileBusyId(id);
      try {
        await downloadAuthedFile(`${url}?download=1`, name);
      } catch {
        toast.error('Не удалось скачать файл');
      } finally {
        setFileBusyId(null);
      }
    },
    [],
  );

  return (
    <Tabs.Panel
      id="files"
      className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pt-3 pb-4"
    >
      {files.length > 0 ? (
        files.map((file) => (
          <div
            key={file.id}
            className="border-border bg-default/30 flex flex-wrap items-center gap-3 rounded-xl border p-3"
          >
            <div className="bg-muted flex size-10 shrink-0 items-center justify-center rounded-lg">
              <File className="text-muted size-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{file.originalName}</p>
              <p className="text-muted text-xs">{file.sizeLabel}</p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Button
                size="sm"
                variant="tertiary"
                isPending={fileBusyId === file.id}
                onPress={() => void handleOpenFile(file)}
              >
                <Eye className="size-4" />
                Просмотр
              </Button>
              <Button
                size="sm"
                variant="primary"
                isPending={fileBusyId === file.id}
                onPress={() =>
                  void handleDownloadFile(file.url, file.originalName, file.id)
                }
              >
                <ArrowDownToLine className="size-4" />
                Скачать
              </Button>
            </div>
          </div>
        ))
      ) : (
        <p className="text-muted text-sm">Приложений нет.</p>
      )}

      {previewFile && isImageFile(previewFile) ? (
        <DialogImagePreview
          downloadUrl={`${previewFile.url}?download=1`}
          filename={previewFile.originalName}
          isOpen
          url={previewFile.url}
          onOpenChange={(open) => {
            if (!open) setPreviewFile(null);
          }}
        />
      ) : null}

      {previewFile && isPdfFile(previewFile) ? (
        <DialogPdfPreview
          downloadUrl={`${previewFile.url}?download=1`}
          filename={previewFile.originalName}
          isOpen
          url={previewFile.url}
          onOpenChange={(open) => {
            if (!open) setPreviewFile(null);
          }}
        />
      ) : null}
    </Tabs.Panel>
  );
}
