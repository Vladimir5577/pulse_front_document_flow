'use client';

import { ArrowDownToLine, File, FileLetterP, FileLetterW, FileLetterX, MusicNote, TrashBin } from '@gravity-ui/icons';
import { Spinner, Tooltip } from '@heroui/react';
import Image from 'next/image';
import { useState, type KeyboardEvent } from 'react';
import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { DialogAudioPreview } from '@/components/DialogAudioPreview';
import { DialogDocxPreview } from '@/components/DialogDocxPreview';
import { DialogImagePreview } from '@/components/DialogImagePreview';
import { DialogPdfPreview } from '@/components/DialogPdfPreview';
import { DialogXlsxPreview } from '@/components/DialogXlsxPreview';
import { formatFileSize } from '@/lib/utils';
import type { BoardCardAttachment } from '@/types/features/projects';
import {
  downloadKanbanAttachment,
  isDocxAttachment,
  isImageAttachment,
  isMp3Attachment,
  isPdfAttachment,
  isXlsxAttachment,
  kanbanAttachmentDownloadPath,
} from './utils';

const FILE_ICONS = {
  pdf: { Icon: FileLetterP, className: 'text-danger size-10' },
  doc: { Icon: FileLetterW, className: 'text-blue-600 size-10' },
  xls: { Icon: FileLetterX, className: 'text-emerald-600 size-10' },
  mp3: { Icon: MusicNote, className: 'text-accent size-10' },
  file: { Icon: File, className: 'text-muted size-10' },
} as const;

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
  const confirmDialog = useConfirm();
  const [isDownloading, setIsDownloading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isCardHovered, setIsCardHovered] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const isImage = isImageAttachment(attachment);
  const isDocx = isDocxAttachment(attachment);
  const isXlsx = isXlsxAttachment(attachment);
  const isPdf = isPdfAttachment(attachment);
  const isMp3 = isMp3Attachment(attachment);
  const disabled = actionsDisabled || isDownloading || isDeleting;
  const showImagePreview = isImage && Boolean(attachment.previewUrl);
  const canOpenPreview = (isImage || isDocx || isXlsx || isPdf || isMp3) && !disabled;
  const actionVariant = isCardHovered ? 'primary' : 'ghost';
  const { Icon: FileIcon, className: fileIconClassName } = FILE_ICONS[
    (isPdf && 'pdf') ||
    (isDocx && 'doc') ||
    (isXlsx && 'xls') ||
    (isMp3 && 'mp3') ||
    'file'
  ];

  const openPreview = () => {
    if (canOpenPreview) {
      setIsCardHovered(false);
      setIsPreviewOpen(true);
    }
  };

  const handlePreviewKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!canOpenPreview) return;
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

    const confirmed = await confirmDialog({
      title: 'Удалить вложение?',
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!confirmed) return;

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
          canOpenPreview ? 'cursor-pointer' : ''
        }`}
        role={canOpenPreview ? 'button' : undefined}
        tabIndex={canOpenPreview ? 0 : undefined}
        onClick={openPreview}
        onKeyDown={handlePreviewKeyDown}
      >
        {showImagePreview ? (
          <Image
            fill
            unoptimized
            alt={attachment.filename}
            className="pointer-events-none object-cover"
            sizes="150px"
            src={attachment.previewUrl!}
          />
        ) : (
          <div className="flex size-full items-center justify-center">
            <FileIcon aria-hidden className={fileIconClassName} />
          </div>
        )}

        <div
          className="absolute top-1 right-1 flex gap-1"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
        >
          <ButtonIcon
            className={actionVariant === 'ghost' ? 'bg-black/40 text-white' : ''}
            isDisabled={disabled}
            label="Скачать файл"
            size="sm"
            variant={actionVariant}
            onPress={() => void handleDownload()}
          >
            {isDownloading ? (
              <Spinner className="size-3.5" color="current" size="sm" />
            ) : (
              <ArrowDownToLine className="size-3.5" />
            )}
          </ButtonIcon>
          {onAttachmentDelete ? (
            <ButtonIcon
              className={actionVariant === 'ghost' ? 'bg-black/40 text-white' : ''}
              isDisabled={disabled}
              label="Удалить файл"
              size="sm"
              variant={actionVariant}
              onPress={() => void handleDelete()}
            >
              {isDeleting ? (
                <Spinner className="size-3.5" color="current" size="sm" />
              ) : (
                <TrashBin className="size-3.5" />
              )}
            </ButtonIcon>
          ) : null}
        </div>

        <Tooltip delay={300}>
          <Tooltip.Trigger
            aria-label={attachment.filename}
            className={`bg-black/50 text-white absolute inset-x-0 bottom-0 z-10 flex w-full items-end justify-between gap-1 px-1 pt-1 pb-1 ${
              canOpenPreview ? 'cursor-pointer' : 'cursor-default'
            }`}
            onPointerDown={(event) => {
              if (!canOpenPreview) event.stopPropagation();
            }}
            onClick={(event) => {
              if (!canOpenPreview) event.stopPropagation();
            }}
          >
            <span
              className={`min-w-0 flex-1 truncate text-left text-[10px] leading-tight${
                !isImage && canOpenPreview ? ' underline underline-offset-[2px]' : ''
              }`}
            >
              {attachment.filename}
            </span>
            <span
              className={`text-white/55 shrink-0 text-[10px] leading-tight${
                !isImage && canOpenPreview ? ' underline underline-offset-[2px]' : ''
              }`}
            >
              {formatFileSize(attachment.sizeBytes)}
            </span>
          </Tooltip.Trigger>
          <Tooltip.Content placement="top">{attachment.filename}, размер {formatFileSize(attachment.sizeBytes)}</Tooltip.Content>
        </Tooltip>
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
    </article>
  );
}
