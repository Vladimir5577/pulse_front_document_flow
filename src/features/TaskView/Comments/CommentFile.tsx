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
  /** Корзина помечает файл на удаление, на сервер уйдёт при сохранении. */
  onDelete?: () => void;
  deleteDisabled?: boolean;
};

export function CommentFile({
  path,
  attachment,
  activeButtons,
  isPending = false,
  onDelete,
  deleteDisabled,
}: CommentFileProps) {
  const downloadUrl = `${path}/${attachment.id}/download`;

  return (
    <AttachmentFile
      activeButtons={activeButtons}
      attachment={attachment}
      confirmDelete={false}
      deleteDisabled={deleteDisabled}
      downloadUrl={downloadUrl}
      inlineUrl={`${downloadUrl}?inline=1`}
      isPending={isPending}
      size={100}
      onDelete={onDelete}
    />
  );
}
