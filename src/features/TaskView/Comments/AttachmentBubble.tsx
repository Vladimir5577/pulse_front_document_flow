'use client';

import { ArrowDownToLine, Paperclip, TrashBin } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import Image from 'next/image';
import { useState } from 'react';
import {
  downloadKanbanAttachment,
  isDocxAttachment,
  isImageAttachment,
  isMp3Attachment,
  isPdfAttachment,
  isXlsxAttachment,
  kanbanAttachmentDownloadPath,
} from '@/components/Attachments/utils';
import { useConfirm } from '@/components/Dialog';
import { DialogAudioPreview } from '@/components/DialogAudioPreview';
import { DialogDocxPreview } from '@/components/DialogDocxPreview';
import { DialogImagePreview } from '@/components/DialogImagePreview';
import { DialogPdfPreview } from '@/components/DialogPdfPreview';
import { DialogXlsxPreview } from '@/components/DialogXlsxPreview';
import { formatFileSize } from '@/lib/utils';
import type { BoardCardAttachment } from '@/types/features/projects';
import { commentButtonClassName, formatChatMessageDate, getAuthorColor } from '@/features/Projects/utils/commentsUtils';

type ChatAttachmentBubbleProps = {
  cardId: number;
  attachment: BoardCardAttachment;
  authorName: string;
  isOwn: boolean;
  canEdit: boolean;
  onDelete: (attachmentId: number) => Promise<void>;
};

export function AttachmentBubble({
  cardId,
  attachment,
  authorName,
  isOwn,
  canEdit,
  onDelete,
}: ChatAttachmentBubbleProps) {
  const confirmDialog = useConfirm();
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const isImage = isImageAttachment(attachment);
  const isDocx = isDocxAttachment(attachment);
  const isXlsx = isXlsxAttachment(attachment);
  const isPdf = isPdfAttachment(attachment);
  const isMp3 = isMp3Attachment(attachment);
  const canPreview = isImage || isDocx || isXlsx || isPdf || isMp3;
  const showPreviewUnderline = isDocx || isXlsx || isPdf || isMp3;
  const previewUrl = attachment.previewUrl;

  const authorColor = getAuthorColor(authorName);
  const mixPercent = isOwn ? 18 : 10;

  const handleDelete = async () => {
    const confirmed = await confirmDialog({
      title: 'Удалить вложение?',
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!confirmed) return;

    setIsDeleting(true);
    try {
      await onDelete(attachment.id);
    } finally {
      setIsDeleting(false);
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

  const fileMeta = (
    <>
      <Paperclip className="size-3 shrink-0" />
      <span
        className={`min-w-0 truncate${showPreviewUnderline ? ' underline underline-offset-[2px]' : ''}`}
      >
        {attachment.filename}
      </span>
      <span className={`shrink-0${showPreviewUnderline ? ' underline underline-offset-[2px]' : ''}`}>
        · {formatFileSize(attachment.sizeBytes)}
      </span>
    </>
  );

  const attachmentActions = (
    <div className="text-muted flex flex-wrap items-center gap-1 text-xs">
      {canPreview ? (
        <button
          type="button"
          className="inline-flex min-w-0 max-w-full cursor-pointer items-center gap-1 text-left"
          onClick={() => setIsPreviewOpen(true)}
        >
          {fileMeta}
        </button>
      ) : (
        <span className="inline-flex min-w-0 max-w-full items-center gap-1">{fileMeta}</span>
      )}
      {isOwn && canEdit && (
        <span className="inline-flex" title="Удалить вложение">
          <Button
            isIconOnly
            aria-label="Удалить вложение"
            className={commentButtonClassName}
            isDisabled={isDeleting || isDownloading}
            size="sm"
            variant="ghost"
            onPress={() => void handleDelete()}
          >
            <TrashBin className="size-3.5" />
          </Button>
        </span>
      )}
      <span className="inline-flex" title="Скачать файл">
        <Button
          isIconOnly
          aria-label="Скачать файл"
          className={commentButtonClassName}
          isDisabled={isDownloading || isDeleting}
          size="sm"
          variant="ghost"
          onPress={() => void handleDownload()}
        >
          {isDownloading ? (
            <Spinner className="size-3.5" color="current" size="sm" />
          ) : (
            <ArrowDownToLine className="size-3.5" />
          )}
        </Button>
      </span>
    </div>
  );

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
                {previewUrl ? (
                  <button
                    className="block cursor-pointer overflow-hidden"
                    type="button"
                    onClick={() => setIsPreviewOpen(true)}
                  >
                    <Image
                      alt={attachment.filename}
                      className="h-32 w-auto rounded-md"
                      height={192}
                      src={previewUrl}
                      unoptimized
                      width={240}
                    />
                  </button>
                ) : null}
                {attachmentActions}
              </div>
            ) : (
              attachmentActions
            )}
          </div>

          <div className="text-muted mt-1.5 text-xs">
            {formatChatMessageDate(attachment.createdAt)}
          </div>
        </div>
      </div>

      {isImage ? (
        <DialogImagePreview
          downloadUrl={kanbanAttachmentDownloadPath(cardId, attachment.id)}
          filename={attachment.filename}
          isOpen={isPreviewOpen}
          url={kanbanAttachmentDownloadPath(cardId, attachment.id, true)}
          onOpenChange={setIsPreviewOpen}
        />
      ) : null}

      {isDocx ? (
        <DialogDocxPreview
          downloadUrl={kanbanAttachmentDownloadPath(cardId, attachment.id)}
          filename={attachment.filename}
          isOpen={isPreviewOpen}
          url={kanbanAttachmentDownloadPath(cardId, attachment.id, true)}
          onOpenChange={setIsPreviewOpen}
        />
      ) : null}

      {isXlsx ? (
        <DialogXlsxPreview
          downloadUrl={kanbanAttachmentDownloadPath(cardId, attachment.id)}
          filename={attachment.filename}
          isOpen={isPreviewOpen}
          url={kanbanAttachmentDownloadPath(cardId, attachment.id, true)}
          onOpenChange={setIsPreviewOpen}
        />
      ) : null}

      {isPdf ? (
        <DialogPdfPreview
          downloadUrl={kanbanAttachmentDownloadPath(cardId, attachment.id)}
          filename={attachment.filename}
          isOpen={isPreviewOpen}
          url={kanbanAttachmentDownloadPath(cardId, attachment.id, true)}
          onOpenChange={setIsPreviewOpen}
        />
      ) : null}

      {isMp3 ? (
        <DialogAudioPreview
          downloadUrl={kanbanAttachmentDownloadPath(cardId, attachment.id)}
          filename={attachment.filename}
          isOpen={isPreviewOpen}
          url={kanbanAttachmentDownloadPath(cardId, attachment.id, true)}
          onOpenChange={setIsPreviewOpen}
        />
      ) : null}
    </>
  );
}
