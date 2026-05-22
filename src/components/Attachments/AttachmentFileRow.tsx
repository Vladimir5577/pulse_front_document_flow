'use client';

import { Paperclip, TrashBin } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { formatFileSize } from '@/lib/utils';
import type { BoardCardAttachment } from '@/types/features/projects';
import { kanbanAttachmentDownloadUrl } from './utils';

type AttachmentFileRowProps = {
  cardId: number;
  attachment: BoardCardAttachment;
  onAttachmentDelete?: (attachment: BoardCardAttachment) => void | Promise<void>;
  actionsDisabled?: boolean;
};

export function AttachmentFileRow({
  cardId,
  attachment,
  onAttachmentDelete,
  actionsDisabled,
}: AttachmentFileRowProps) {
  const downloadUrl = kanbanAttachmentDownloadUrl(cardId, attachment.id);

  return (
    <div className="border-separator flex items-center justify-between gap-2 border-b py-1 last:border-b-0">
      <a
        className="text-accent inline-flex min-w-0 flex-1 items-center gap-1.5 text-sm hover:underline"
        href={downloadUrl}
        rel="noopener noreferrer"
        target="_blank"
      >
        <Paperclip className="size-3.5 shrink-0" />
        <span className="truncate">{attachment.filename}</span>
      </a>
      <span className="text-muted shrink-0 text-xs">{formatFileSize(attachment.sizeBytes)}</span>
      {onAttachmentDelete ? (
        <Button
          isIconOnly
          aria-label={`Удалить вложение «${attachment.filename}»`}
          className="shrink-0"
          isDisabled={actionsDisabled}
          size="sm"
          variant="ghost"
          onPress={() => void onAttachmentDelete(attachment)}
        >
          <TrashBin className="size-4" />
        </Button>
      ) : null}
    </div>
  );
}
