'use client';

import { useMemo, useState } from 'react';
import { AttachmentFile, type AttachmentFileButton } from '@/components/Attachments/AttachmentFile';
import { getAttachmentPreviewKind } from '@/components/Attachments/utils';
import {
  DialogFilesPreviewer,
  type PreviewFileItem,
} from '@/components/DialogFilesPreviewer';

type DraftFileChipsProps = {
  files: File[];
  activeButtons: readonly AttachmentFileButton[];
  disabled?: boolean;
  onDelete: (index: number) => void;
};

/** Файлы, которые ещё не ушли на сервер: черновик нового комментария или правки. */
export function DraftFileChips({ files, activeButtons, disabled = false, onDelete }: DraftFileChipsProps) {
  const [previewFile, setPreviewFile] = useState<File | null>(null);

  const previewEntries = useMemo(
    () =>
      files.map((file, index) => ({
        file,
        item: {
          id: `${file.name}-${file.size}-${index}`,
          kind: getAttachmentPreviewKind({
            filename: file.name,
            contentType: file.type || null,
          }),
          filename: file.name,
          blob: file,
        } satisfies PreviewFileItem,
      })),
    [files],
  );

  const activePreviewIndex = previewFile
    ? previewEntries.findIndex((entry) => entry.file === previewFile)
    : -1;

  if (files.length === 0) return null;

  return (
    <>
      {files.map((file, index) => (
        <AttachmentFile
          key={`${file.name}-${file.size}-${index}`}
          activeButtons={activeButtons}
          confirmDelete={false}
          deleteDisabled={disabled}
          file={file}
          size={100}
          onDelete={() => onDelete(index)}
          onPreview={() => setPreviewFile(file)}
        />
      ))}
      {activePreviewIndex >= 0 ? (
        <DialogFilesPreviewer
          activeIndex={activePreviewIndex}
          files={previewEntries.map((entry) => entry.item)}
          isOpen
          onActiveIndexChange={(nextIndex) => {
            const next = previewEntries[nextIndex];
            if (next) setPreviewFile(next.file);
          }}
          onOpenChange={(open) => {
            if (!open) setPreviewFile(null);
          }}
        />
      ) : null}
    </>
  );
}
