'use client';

import { ArrowDownToLine, Eye, File, TrashBin } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import { useState } from 'react';

import { AttachmentAddZone } from '@/components/Attachments/AttachmentAddZone';
import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { DialogDocxPreview } from '@/components/DialogDocxPreview';
import { DialogImagePreview } from '@/components/DialogImagePreview';
import { DialogPdfPreview } from '@/components/DialogPdfPreview';
import { downloadAuthedFile } from '@/lib/download';
import { formatDateTimeHumanized } from '@/lib/utils';
import type { AckFile } from '@/types/features/acknowledgment';

import { ackFileDownloadPath, isAckDocx, isAckImage, isAckPdf } from './utils';

type PreviewKind = 'pdf' | 'image' | 'docx';

type AcknowledgmentFilesProps = {
  documentId: number;
  files: AckFile[];
  canUpload?: boolean;
  isUploading?: boolean;
  onUpload?: (files: File[]) => void | Promise<void>;
  onDelete?: (file: AckFile) => void | Promise<void>;
};

export function AcknowledgmentFiles({
  documentId,
  files,
  canUpload = false,
  isUploading = false,
  onUpload,
  onDelete,
}: AcknowledgmentFilesProps) {
  const confirmDialog = useConfirm();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [preview, setPreview] = useState<{ file: AckFile; kind: PreviewKind } | null>(null);

  const previewKind = (name: string): PreviewKind | null => {
    if (isAckPdf(name)) return 'pdf';
    if (isAckImage(name)) return 'image';
    if (isAckDocx(name)) return 'docx';
    return null;
  };

  const handleDownload = async (file: AckFile) => {
    setBusyId(file.id);
    try {
      await downloadAuthedFile(ackFileDownloadPath(documentId, file.id), file.name);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (file: AckFile) => {
    if (!onDelete) return;
    const ok = await confirmDialog({
      title: 'Удалить файл?',
      message: `«${file.name}» будет удалён из черновика.`,
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!ok) return;
    setBusyId(file.id);
    try {
      await onDelete(file);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {canUpload && onUpload ? (
        <AttachmentAddZone disabled={isUploading} isUploading={isUploading} onAttachmentAdd={onUpload} />
      ) : null}

      {files.length === 0 ? (
        <p className="text-muted text-sm">Файлов пока нет</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {files.map((file) => {
            const kind = previewKind(file.name);
            const busy = busyId === file.id;

            return (
              <li
                key={file.id}
                className="border-border bg-default/40 flex min-w-0 items-center gap-2 rounded-xl border px-3 py-2"
              >
                <File className="text-muted size-5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{file.name}</p>
                  <p className="text-muted text-xs">{formatDateTimeHumanized(file.createdAt)}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {kind ? (
                    <ButtonIcon
                      label="Открыть"
                      size="sm"
                      variant="ghost"
                      isDisabled={busy}
                      onPress={() => setPreview({ file, kind })}
                    >
                      <Eye className="size-4" />
                    </ButtonIcon>
                  ) : null}
                  <ButtonIcon
                    label="Скачать"
                    size="sm"
                    variant="ghost"
                    isDisabled={busy}
                    onPress={() => void handleDownload(file)}
                  >
                    {busy ? <Spinner size="sm" color="current" /> : <ArrowDownToLine className="size-4" />}
                  </ButtonIcon>
                  {onDelete ? (
                    <ButtonIcon
                      label="Удалить"
                      size="sm"
                      variant="ghost"
                      isDisabled={busy}
                      onPress={() => void handleDelete(file)}
                    >
                      <TrashBin className="size-4" />
                    </ButtonIcon>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {preview?.kind === 'pdf' ? (
        <DialogPdfPreview
          filename={preview.file.name}
          isOpen
          url={ackFileDownloadPath(documentId, preview.file.id, true)}
          downloadUrl={ackFileDownloadPath(documentId, preview.file.id)}
          onOpenChange={(open) => {
            if (!open) setPreview(null);
          }}
        />
      ) : null}
      {preview?.kind === 'image' ? (
        <DialogImagePreview
          filename={preview.file.name}
          isOpen
          url={ackFileDownloadPath(documentId, preview.file.id, true)}
          downloadUrl={ackFileDownloadPath(documentId, preview.file.id)}
          onOpenChange={(open) => {
            if (!open) setPreview(null);
          }}
        />
      ) : null}
      {preview?.kind === 'docx' ? (
        <DialogDocxPreview
          filename={preview.file.name}
          isOpen
          url={ackFileDownloadPath(documentId, preview.file.id, true)}
          downloadUrl={ackFileDownloadPath(documentId, preview.file.id)}
          onOpenChange={(open) => {
            if (!open) setPreview(null);
          }}
        />
      ) : null}

      {canUpload ? (
        <p className="text-muted text-xs">
          PDF, Word, Excel, JPEG, PNG. Не больше 25 МБ. После публикации файлы не меняются.
        </p>
      ) : null}
    </div>
  );
}

export function AcknowledgmentDownloadAllButton({
  documentId,
  files,
}: {
  documentId: number;
  files: AckFile[];
}) {
  const [busy, setBusy] = useState(false);

  if (files.length === 0) return null;

  return (
    <Button
      size="sm"
      variant="secondary"
      isDisabled={busy}
      onPress={async () => {
        setBusy(true);
        try {
          for (const file of files) {
            await downloadAuthedFile(ackFileDownloadPath(documentId, file.id), file.name);
          }
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? <Spinner size="sm" color="current" /> : <ArrowDownToLine className="size-4" />}
      Скачать все
    </Button>
  );
}
