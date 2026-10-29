'use client';

import { AttachmentFile, type AttachmentFileButton } from '@/components/Attachments/AttachmentFile';

type DraftFileChipsProps = {
  files: File[];
  activeButtons: readonly AttachmentFileButton[];
  disabled?: boolean;
  onDelete: (index: number) => void;
};

/** Файлы, которые ещё не ушли на сервер: черновик нового комментария или правки. */
export function DraftFileChips({ files, activeButtons, disabled = false, onDelete }: DraftFileChipsProps) {
  if (files.length === 0) return null;

  return files.map((file, index) => (
    <AttachmentFile
      key={`${file.name}-${file.size}-${index}`}
      activeButtons={activeButtons}
      confirmDelete={false}
      deleteDisabled={disabled}
      file={file}
      size={100}
      onDelete={() => onDelete(index)}
    />
  ));
}
