'use client';

import { Paperclip, TrashBin } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { useState } from 'react';
import { formatFileSize } from '@/lib/utils';
import type { BoardCardAttachment } from '@/types/features/projects';
import { getAttachmentPreviewSrc, kanbanAttachmentDownloadUrl } from './utils';

type AttachmentImagePreviewProps = {
  cardId: number;
  attachment: BoardCardAttachment;
  onAttachmentDelete?: (attachment: BoardCardAttachment) => void | Promise<void>;
  actionsDisabled?: boolean;
};

export function AttachmentImagePreview({
  cardId,
  attachment,
  onAttachmentDelete,
  actionsDisabled,
}: AttachmentImagePreviewProps) {
  const [failed, setFailed] = useState(false);
  const downloadUrl = kanbanAttachmentDownloadUrl(cardId, attachment.id);
  const previewSrc = getAttachmentPreviewSrc(cardId, attachment);

  if (failed) {
    return (
      <a
        className="text-accent inline-flex items-center gap-1 text-sm hover:underline"
        href={downloadUrl}
        rel="noopener noreferrer"
        target="_blank"
      >
        <Paperclip className="size-3.5 shrink-0" />
        {attachment.filename}
      </a>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="relative inline-block max-w-full">
        <a href={downloadUrl} rel="noopener noreferrer" target="_blank">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt={attachment.filename}
            className="border-separator max-h-48 max-w-full rounded-md border object-contain"
            src={previewSrc}
            onError={() => setFailed(false)}
          />
        </a>
        {onAttachmentDelete ? (
          <Button
            isIconOnly
            aria-label={`Удалить вложение «${attachment.filename}»`}
            className=""
            isDisabled={actionsDisabled}
            size="sm"
            variant="ghost"
            onPress={() => void onAttachmentDelete(attachment)}
          >
            <TrashBin className="size-4" />
          </Button>
        ) : null}
      </div>
      <a
        className="text-muted text-xs hover:underline"
        href={downloadUrl}
        rel="noopener noreferrer"
        target="_blank"
      >
        {attachment.filename} ({formatFileSize(attachment.sizeBytes)})
      </a>
    </div>
  );
}
