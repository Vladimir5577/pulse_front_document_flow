'use client';

import { ArrowDownToLine, File, TrashBin } from '@gravity-ui/icons';
import { Button, Spinner, Tooltip } from '@heroui/react';
import Image from 'next/image';
import { useState, type KeyboardEvent } from 'react';
import { formatFileSize } from '@/lib/utils';
import type { BoardCardAttachment } from '@/types/features/projects';
import { ImagePreviewDialog } from './ImagePreviewDialog';
import { useKanbanAttachmentBlobUrl } from './hooks/useKanbanAttachmentBlobUrl';
import { downloadKanbanAttachment, isImageAttachment } from './utils';

type AttachmentFileProps = {
  cardId: number;
  attachment: BoardCardAttachment;
  onAttachmentDelete?: (attachment: BoardCardAttachment) => void | Promise<void>;
  actionsDisabled?: boolean;
};

export function AttachmentFile({
  cardId,
  attachment,
  onAttachmentDelete,
  actionsDisabled,
}: AttachmentFileProps) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isCardHovered, setIsCardHovered] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const isImage = isImageAttachment(attachment);
  const { blobUrl, failed, loading } = useKanbanAttachmentBlobUrl(
    cardId,
    attachment.id,
    isImage,
  );
  const disabled = actionsDisabled || isDownloading || isDeleting;
  const showImagePreview = isImage && !failed && blobUrl;
  const canOpenImagePreview = isImage && showImagePreview && !disabled;
  const actionVariant = isCardHovered ? 'primary' : 'ghost';

  const openImagePreview = () => {
    if (canOpenImagePreview) {
      setIsCardHovered(false);
      setIsPreviewOpen(true);
    }
  };

  const handlePreviewKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!canOpenImagePreview) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setIsPreviewOpen(true);
    }
  };

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      await downloadKanbanAttachment(cardId, attachment.id, attachment.filename);
    } finally {
      setIsDownloading(false);
    }
  };

  const handleDelete = async () => {
    if (!onAttachmentDelete) return;

    setIsDeleting(true);
    try {
      await onAttachmentDelete(attachment);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <article
      className="relative size-[150px] shrink-0"
      onPointerEnter={() => setIsCardHovered(true)}
      onPointerLeave={() => setIsCardHovered(false)}
    >
      <div
        className={`border-separator bg-default relative size-full overflow-hidden rounded-md border ${
          canOpenImagePreview ? 'cursor-pointer' : ''
        }`}
        role={canOpenImagePreview ? 'button' : undefined}
        tabIndex={canOpenImagePreview ? 0 : undefined}
        onClick={openImagePreview}
        onKeyDown={handlePreviewKeyDown}
      >
        {showImagePreview ? (
          <Image
            fill
            unoptimized
            alt={attachment.filename}
            className="pointer-events-none object-cover"
            sizes="150px"
            src={blobUrl}
          />
        ) : isImage && loading ? (
          <div className="flex size-full items-center justify-center">
            <Spinner color="accent" size="sm" />
          </div>
        ) : (
          <div className="flex size-full items-center justify-center">
            <File aria-hidden className="text-muted size-10" />
          </div>
        )}

        <div
          className="absolute top-1 right-1 flex gap-1"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
        >
          <Tooltip delay={300}>
            <Button
              isIconOnly
              aria-label="Скачать файл"
              className={actionVariant === 'ghost' ? 'bg-black/40 text-white' : ''}
              isDisabled={disabled}
              size="sm"
              variant={actionVariant}
              onPress={() => void handleDownload()}
            >
              {isDownloading ? (
                <Spinner className="size-3.5" color="current" size="sm" />
              ) : (
                <ArrowDownToLine className="size-3.5" />
              )}
            </Button>
            <Tooltip.Content>Скачать файл</Tooltip.Content>
          </Tooltip>
          {onAttachmentDelete ? (
            <Tooltip delay={300}>
              <Button
                isIconOnly
                aria-label="Удалить файл"
                className={actionVariant === 'ghost' ? 'bg-black/40 text-white' : ''}
                isDisabled={disabled}
                size="sm"
                variant={actionVariant}
                onPress={() => void handleDelete()}
              >
                {isDeleting ? (
                  <Spinner className="size-3.5" color="current" size="sm" />
                ) : (
                  <TrashBin className="size-3.5" />
                )}
              </Button>
              <Tooltip.Content>Удалить файл</Tooltip.Content>
            </Tooltip>
          ) : null}
        </div>

        <Tooltip delay={300}>
          <Tooltip.Trigger
            aria-label={attachment.filename}
            className="bg-black/50 text-white absolute inset-x-0 bottom-0 z-10 flex w-full cursor-default items-end justify-between gap-1 px-1 pt-1 pb-1"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => event.stopPropagation()}
          >
            <span className="min-w-0 flex-1 truncate text-left text-[10px] leading-tight">
              {attachment.filename}
            </span>
            <span className="text-white/55 shrink-0 text-[10px] leading-tight">
              {formatFileSize(attachment.sizeBytes)}
            </span>
          </Tooltip.Trigger>
          <Tooltip.Content placement="top">{attachment.filename}, размер {formatFileSize(attachment.sizeBytes)}</Tooltip.Content>
        </Tooltip>
      </div>

      {isImage ? (
        <ImagePreviewDialog
          attachment={attachment}
          cardId={cardId}
          isOpen={isPreviewOpen}
          onOpenChange={setIsPreviewOpen}
        />
      ) : null}
    </article>
  );
}
