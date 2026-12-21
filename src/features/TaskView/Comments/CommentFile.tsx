'use client';

import { AttachmentFile, type AttachmentFileButton } from '@/components/Attachments/AttachmentFile';
import type { BoardCardAttachment } from '@/types/features/projects';

type CommentFileProps = {
  /** Коллекция файлов комментария. */
  path: string;
  attachment: BoardCardAttachment;
  activeButtons: readonly AttachmentFileButton[];
  /** Файл ещё летит на сервер — вместо «скачать» спиннер, превью недоступно. */
  isPending?: boolean;
  onPreview?: () => void;
};

export function CommentFile({
  path,
  attachment,
  activeButtons,
  isPending = false,
  onPreview,
}: CommentFileProps) {
  const downloadUrl = `${path}/${attachment.id}/download`;

  return (
    <AttachmentFile
      activeButtons={activeButtons}
      attachment={attachment}
      downloadUrl={downloadUrl}
      inlineUrl={`${downloadUrl}?inline=1`}
      isPending={isPending}
      size={100}
      onPreview={onPreview}
    />
  );
}
