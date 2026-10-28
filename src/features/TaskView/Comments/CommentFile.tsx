'use client';

import { ArrowDownToLine, Paperclip, Xmark } from '@gravity-ui/icons';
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
import { DialogAudioPreview } from '@/components/DialogAudioPreview';
import { DialogDocxPreview } from '@/components/DialogDocxPreview';
import { DialogImagePreview } from '@/components/DialogImagePreview';
import { DialogPdfPreview } from '@/components/DialogPdfPreview';
import { DialogXlsxPreview } from '@/components/DialogXlsxPreview';
import { formatFileSize } from '@/lib/utils';
import type { BoardCardAttachment } from '@/types/features/projects';
import { commentButtonClassName } from '@/features/Projects/utils/commentsUtils';

type CommentFileProps = {
  cardId: number;
  attachment: BoardCardAttachment;
  /** Файл ещё летит на сервер — вместо «скачать» спиннер, превью недоступно. */
  isPending?: boolean;
  /** Режим правки комментария: ✕ помечает файл на удаление, на сервер уйдёт при сохранении. */
  onRemove?: () => void;
  removeDisabled?: boolean;
};

export function CommentFile({
  cardId,
  attachment,
  isPending = false,
  onRemove,
  removeDisabled,
}: CommentFileProps) {
  const [isBusy, setIsBusy] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const isImage = isImageAttachment(attachment);
  const isDocx = isDocxAttachment(attachment);
  const isXlsx = isXlsxAttachment(attachment);
  const isPdf = isPdfAttachment(attachment);
  const isMp3 = isMp3Attachment(attachment);
  const canPreview = !isPending && (isImage || isDocx || isXlsx || isPdf || isMp3);
  const previewUrl = attachment.previewUrl;

  const run = async (action: () => Promise<void>) => {
    setIsBusy(true);
    try {
      await action();
    } finally {
      setIsBusy(false);
    }
  };

  const fileMeta = (
    <>
      <Paperclip className="size-3 shrink-0" />
      <span className={`min-w-0 truncate${canPreview ? ' underline underline-offset-[2px]' : ''}`}>
        {attachment.filename}
      </span>
      <span className={`shrink-0${canPreview ? ' underline underline-offset-[2px]' : ''}`}>
        · {formatFileSize(attachment.sizeBytes)}
      </span>
    </>
  );

  const actions = (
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
      {isPending ? (
        <Spinner className="size-3.5" color="current" size="sm" />
      ) : (
        <span className="inline-flex" title="Скачать файл">
          <Button
            isIconOnly
            aria-label="Скачать файл"
            className={commentButtonClassName}
            isDisabled={isBusy}
            size="sm"
            variant="ghost"
            onPress={() =>
              void run(() => downloadKanbanAttachment(cardId, attachment))
            }
          >
            {isBusy ? (
              <Spinner className="size-3.5" color="current" size="sm" />
            ) : (
              <ArrowDownToLine className="size-3.5" />
            )}
          </Button>
        </span>
      )}
      {onRemove ? (
        <span className="inline-flex" title="Убрать файл">
          <Button
            isIconOnly
            aria-label="Убрать файл"
            className={commentButtonClassName}
            isDisabled={isBusy || removeDisabled}
            size="sm"
            variant="ghost"
            onPress={onRemove}
          >
            <Xmark className="size-3.5" />
          </Button>
        </span>
      ) : null}
    </div>
  );

  return (
    <>
      {isImage && previewUrl ? (
        <div className="flex flex-col gap-1">
          <button
            className="block cursor-pointer overflow-hidden"
            disabled={!canPreview}
            type="button"
            onClick={() => setIsPreviewOpen(true)}
          >
            <Image
              alt={attachment.filename}
              className="h-16 w-auto rounded-md"
              height={96}
              src={previewUrl}
              unoptimized
              width={120}
            />
          </button>
          {actions}
        </div>
      ) : (
        actions
      )}

      {isImage ? (
        <DialogImagePreview
          downloadUrl={kanbanAttachmentDownloadPath(cardId, attachment)}
          filename={attachment.filename}
          isOpen={isPreviewOpen}
          url={kanbanAttachmentDownloadPath(cardId, attachment, true)}
          onOpenChange={setIsPreviewOpen}
        />
      ) : null}

      {isDocx ? (
        <DialogDocxPreview
          downloadUrl={kanbanAttachmentDownloadPath(cardId, attachment)}
          filename={attachment.filename}
          isOpen={isPreviewOpen}
          url={kanbanAttachmentDownloadPath(cardId, attachment, true)}
          onOpenChange={setIsPreviewOpen}
        />
      ) : null}

      {isXlsx ? (
        <DialogXlsxPreview
          downloadUrl={kanbanAttachmentDownloadPath(cardId, attachment)}
          filename={attachment.filename}
          isOpen={isPreviewOpen}
          url={kanbanAttachmentDownloadPath(cardId, attachment, true)}
          onOpenChange={setIsPreviewOpen}
        />
      ) : null}

      {isPdf ? (
        <DialogPdfPreview
          downloadUrl={kanbanAttachmentDownloadPath(cardId, attachment)}
          filename={attachment.filename}
          isOpen={isPreviewOpen}
          url={kanbanAttachmentDownloadPath(cardId, attachment, true)}
          onOpenChange={setIsPreviewOpen}
        />
      ) : null}

      {isMp3 ? (
        <DialogAudioPreview
          downloadUrl={kanbanAttachmentDownloadPath(cardId, attachment)}
          filename={attachment.filename}
          isOpen={isPreviewOpen}
          url={kanbanAttachmentDownloadPath(cardId, attachment, true)}
          onOpenChange={setIsPreviewOpen}
        />
      ) : null}
    </>
  );
}
