'use client';

import { Paperclip, TrashBin } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import Image from 'next/image';
import { useState } from 'react';
import { ImagePreviewDialog } from '@/components/Attachments/ImagePreviewDialog';
import { useKanbanAttachmentBlobUrl } from '@/components/Attachments/hooks/useKanbanAttachmentBlobUrl';
import { downloadKanbanAttachment, isImageAttachment } from '@/components/Attachments/utils';
import { formatFileSize } from '@/lib/utils';
import type { BoardCardAttachment } from '@/types/features/projects';
import { commentButtonClassName, formatChatMessageDate, getAuthorColor } from './chatUtils';

type ChatAttachmentBubbleProps = {
  cardId: number;
  attachment: BoardCardAttachment;
  authorName: string;
  isOwn: boolean;
  canEdit: boolean;
  onDelete: (attachmentId: number) => Promise<void>;
};

export function ChatAttachmentBubble({
  cardId,
  attachment,
  authorName,
  isOwn,
  canEdit,
  onDelete,
}: ChatAttachmentBubbleProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const isImage = isImageAttachment(attachment);
  const { blobUrl, failed, loading } = useKanbanAttachmentBlobUrl(cardId, attachment.id, isImage);

  const authorColor = getAuthorColor(authorName);
  const mixPercent = isOwn ? 18 : 10;

  const handleDelete = async () => {
    if (!window.confirm('Удалить вложение?')) return;

    setIsDeleting(true);
    try {
      await onDelete(attachment.id);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <div className={`flex max-w-[92%] ${isOwn ? 'ms-auto justify-end' : 'me-auto justify-start'}`}>
        <div
          className="min-w-0 rounded-xl border-s-2 px-3 py-2"
          style={{
            borderLeftColor: authorColor,
            borderRightColor: isOwn ? authorColor : 'transparent',
            backgroundColor: `color-mix(in srgb, ${authorColor} ${mixPercent}%, transparent)`,
          }}
        >
          <span className="mb-1 block text-xs font-semibold" style={{ color: authorColor }}>
            {authorName}
          </span>

          <div className="text-sm">
            {isImage ? (
              <div className="flex flex-col gap-1">
                {loading ? (
                  <div className="flex h-32 w-48 items-center justify-center">
                    <Spinner color="current" size="sm" />
                  </div>
                ) : blobUrl && !failed ? (
                  <button
                    className="block overflow-hidden rounded-lg"
                    type="button"
                    onClick={() => setIsPreviewOpen(true)}
                  >
                    <Image
                      alt={attachment.filename}
                      className="max-h-48 max-w-full object-contain"
                      height={192}
                      src={blobUrl}
                      unoptimized
                      width={240}
                    />
                  </button>
                ) : null}
                <div className="text-muted flex flex-wrap items-center gap-1 text-xs">
                  <button
                    className="inline-flex items-center gap-1 hover:underline"
                    type="button"
                    onClick={() => void downloadKanbanAttachment(cardId, attachment.id, attachment.filename)}
                  >
                    <Paperclip className="size-3" />
                    {attachment.filename}
                  </button>
                  <span>· {formatFileSize(attachment.sizeBytes)}</span>
                  {isOwn && canEdit && (
                    <Button
                      isIconOnly
                      aria-label="Удалить вложение"
                      className={commentButtonClassName}
                      isDisabled={isDeleting}
                      size="sm"
                      variant="ghost"
                      onPress={() => void handleDelete()}
                    >
                      <TrashBin className="text-danger size-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  className="inline-flex items-center gap-1 hover:underline"
                  type="button"
                  onClick={() => void downloadKanbanAttachment(cardId, attachment.id, attachment.filename)}
                >
                  <Paperclip className="size-3.5" />
                  {attachment.filename}
                </button>
                <span className="text-muted text-xs">{formatFileSize(attachment.sizeBytes)}</span>
                {isOwn && canEdit && (
                  <Button
                    isIconOnly
                    aria-label="Удалить вложение"
                    className={commentButtonClassName}
                    isDisabled={isDeleting}
                    size="sm"
                    variant="ghost"
                    onPress={() => void handleDelete()}
                  >
                    <TrashBin className="text-danger size-3.5" />
                  </Button>
                )}
              </div>
            )}
          </div>

          <div className="text-muted mt-1.5 text-xs">
            {formatChatMessageDate(attachment.createdAt)}
          </div>
        </div>
      </div>

      {isImage && (
        <ImagePreviewDialog
          attachment={attachment}
          cardId={cardId}
          isOpen={isPreviewOpen}
          onOpenChange={setIsPreviewOpen}
        />
      )}
    </>
  );
}
