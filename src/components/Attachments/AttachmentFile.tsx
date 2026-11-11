'use client';

import { ArrowDownToLine, File, FileLetterP, FileLetterW, FileLetterX, MusicNote, TrashBin } from '@gravity-ui/icons';
import { Spinner } from '@heroui/react';
import Image from 'next/image';
import { useEffect, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useConfirm } from '@/components/Dialog';
import { DialogAudioPreview } from '@/components/DialogAudioPreview';
import { DialogDocxPreview } from '@/components/DialogDocxPreview';
import { DialogImagePreview } from '@/components/DialogImagePreview';
import { DialogPdfPreview } from '@/components/DialogPdfPreview';
import { DialogXlsxPreview } from '@/components/DialogXlsxPreview';
import { downloadAuthedFile, triggerBrowserDownload } from '@/lib/download';
import { formatFileSize } from '@/lib/utils';
import type { BoardCardAttachment } from '@/types/features/projects';
import {
  isDocxAttachment,
  isImageAttachment,
  isMp3Attachment,
  isPdfAttachment,
  isXlsxAttachment,
} from './utils';

function TileActionButton({
  label,
  disabled,
  hovered,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  hovered: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  const button = (
    <button
      type="button"
      aria-label={label}
      title={disabled ? undefined : label}
      disabled={disabled}
      className={`inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full disabled:cursor-not-allowed disabled:opacity-50 ${
        hovered ? 'bg-accent text-accent-foreground' : 'bg-black/40 text-white'
      }`}
      onClick={onClick}
    >
      {children}
    </button>
  );

  if (!disabled) return button;

  return (
    <span className="inline-flex" title={label}>
      {button}
    </span>
  );
}

const FILE_ICONS = {
  pdf: { Icon: FileLetterP, className: 'text-danger' },
  doc: { Icon: FileLetterW, className: 'text-blue-600' },
  xls: { Icon: FileLetterX, className: 'text-emerald-600' },
  mp3: { Icon: MusicNote, className: 'text-accent' },
  file: { Icon: File, className: 'text-muted' },
} as const;

export type AttachmentFileButton = 'download' | 'delete';

type AttachmentFileActions = {
  /** Описание не передаёт: скачать и удалить, если есть `onAttachmentDelete`. */
  activeButtons?: readonly AttachmentFileButton[];
  /** Описание — 150. Комментарии передают 100. */
  size?: 100 | 150;
  isPending?: boolean;
  actionsDisabled?: boolean;
  /** Описание подтверждает удаление. Комментарии передают `false`. */
  confirmDelete?: boolean;
  onDelete?: () => void | Promise<void>;
  deleteDisabled?: boolean;
};

type SavedAttachmentFileProps = AttachmentFileActions & {
  file?: undefined;
  downloadUrl: string;
  inlineUrl: string;
  attachment: BoardCardAttachment;
  onAttachmentDelete?: (attachment: BoardCardAttachment) => void | Promise<void>;
};

type DraftAttachmentFileProps = AttachmentFileActions & {
  file: File;
};

export type AttachmentFileProps = SavedAttachmentFileProps | DraftAttachmentFileProps;

export function AttachmentFile(props: AttachmentFileProps) {
  const {
    activeButtons,
    size = 150,
    isPending = false,
    actionsDisabled = false,
    confirmDelete,
    onDelete,
    deleteDisabled = false,
  } = props;
  const confirmDialog = useConfirm();
  const file = props.file;
  const attachment = file ? undefined : props.attachment;
  const onAttachmentDelete = file ? undefined : props.onAttachmentDelete;
  const filename = file ? file.name : attachment!.filename;
  const contentType = file ? file.type || null : attachment!.contentType;
  const sizeBytes = file ? file.size : attachment!.sizeBytes;
  const previewUrl = file ? null : attachment!.previewUrl;
  const downloadUrl = file ? undefined : props.downloadUrl;
  const inlineUrl = file ? undefined : props.inlineUrl;
  const buttons = activeButtons ?? (onAttachmentDelete || onDelete ? ['download', 'delete'] : ['download']);
  const showDownload = buttons.includes('download');
  const showDelete = buttons.includes('delete');
  const shouldConfirm = confirmDelete ?? Boolean(onAttachmentDelete);

  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isCardHovered, setIsCardHovered] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  const meta: BoardCardAttachment = {
    id: attachment?.id ?? 0,
    filename,
    contentType,
    sizeBytes,
    createdAt: attachment?.createdAt ?? null,
    previewUrl: previewUrl ?? null,
  };
  const isImage = isImageAttachment(meta);
  const isDocx = isDocxAttachment(meta);
  const isXlsx = isXlsxAttachment(meta);
  const isPdf = isPdfAttachment(meta);
  const isMp3 = isMp3Attachment(meta);

  useEffect(() => {
    if (!file || !isImage) return;
    const url = URL.createObjectURL(file);
    setObjectUrl(url);
    return () => {
      URL.revokeObjectURL(url);
      setObjectUrl(null);
    };
  }, [file, isImage]);

  const imageSrc = objectUrl ?? previewUrl ?? null;
  const busy = actionsDisabled || isDownloading || isDeleting;
  const canPreviewType = isImage || isDocx || isXlsx || isPdf || isMp3;
  const canOpenPreview = canPreviewType && !isPending && !busy && Boolean(file || inlineUrl);
  const iconSizeClass = size === 150 ? 'size-10' : 'size-7';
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
    if (isPending || busy) return;
    setIsDownloading(true);
    try {
      if (file) {
        triggerBrowserDownload(file, filename);
        return;
      }
      if (downloadUrl) await downloadAuthedFile(downloadUrl, filename);
    } finally {
      setIsDownloading(false);
    }
  };

  const handleDelete = async () => {
    const remove = onDelete ?? (onAttachmentDelete && attachment ? () => onAttachmentDelete(attachment) : undefined);
    if (!remove || deleteDisabled || busy) return;
    if (shouldConfirm) {
      const confirmed = await confirmDialog({
        title: 'Удалить вложение?',
        confirmLabel: 'Удалить',
        danger: true,
      });
      if (!confirmed) return;
    }
    setIsDeleting(true);
    try {
      await remove();
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <article
      data-attachment-tile=""
      className={`relative shrink-0 ${size === 150 ? 'size-[150px]' : 'size-[100px]'}`}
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
        {isImage && imageSrc ? (
          imageSrc.startsWith('blob:') ? (
            // ponytail: next/image не принимает blob:, обычный img пока превью локальное
            // eslint-disable-next-line @next/next/no-img-element
            <img alt={filename} className="pointer-events-none size-full object-cover" src={imageSrc} />
          ) : (
            <Image
              fill
              unoptimized
              alt={filename}
              className="pointer-events-none object-cover"
              sizes={size === 150 ? '150px' : '100px'}
              src={imageSrc}
            />
          )
        ) : (
          <div className="flex size-full items-center justify-center">
            <FileIcon aria-hidden className={`${fileIconClassName} ${iconSizeClass}`} />
          </div>
        )}

        {showDownload || showDelete ? (
          <div
            className="absolute top-1 right-1 flex gap-1"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => event.stopPropagation()}
          >
            {showDownload ? (
              <TileActionButton
                disabled={isPending || busy}
                hovered={isCardHovered}
                label="Скачать файл"
                onClick={() => void handleDownload()}
              >
                {isPending || isDownloading ? (
                  <Spinner className="size-3.5" color="current" size="sm" />
                ) : (
                  <ArrowDownToLine className="size-3.5" />
                )}
              </TileActionButton>
            ) : null}
            {showDelete ? (
              <TileActionButton
                disabled={deleteDisabled || busy}
                hovered={isCardHovered}
                label="Удалить файл"
                onClick={() => void handleDelete()}
              >
                {isDeleting ? (
                  <Spinner className="size-3.5" color="current" size="sm" />
                ) : (
                  <TrashBin className="size-3.5" />
                )}
              </TileActionButton>
            ) : null}
          </div>
        ) : null}

        <div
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
            title={filename}
            className={`min-w-0 flex-1 truncate text-left text-[10px] leading-tight${
              !isImage && canOpenPreview ? ' underline underline-offset-[2px]' : ''
            }`}
          >
            {filename}
          </span>
          <span
            className={`text-white/55 shrink-0 text-[10px] leading-tight${
              !isImage && canOpenPreview ? ' underline underline-offset-[2px]' : ''
            }`}
          >
            {formatFileSize(sizeBytes)}
          </span>
        </div>
      </div>

      {isImage ? (
        <DialogImagePreview
          blob={file}
          downloadUrl={downloadUrl}
          filename={filename}
          isOpen={isPreviewOpen}
          url={inlineUrl}
          onOpenChange={setIsPreviewOpen}
        />
      ) : null}

      {isDocx ? (
        <DialogDocxPreview
          blob={file}
          downloadUrl={downloadUrl}
          filename={filename}
          isOpen={isPreviewOpen}
          url={inlineUrl}
          onOpenChange={setIsPreviewOpen}
        />
      ) : null}

      {isXlsx ? (
        <DialogXlsxPreview
          blob={file}
          downloadUrl={downloadUrl}
          filename={filename}
          isOpen={isPreviewOpen}
          url={inlineUrl}
          onOpenChange={setIsPreviewOpen}
        />
      ) : null}

      {isPdf ? (
        <DialogPdfPreview
          blob={file}
          downloadUrl={downloadUrl}
          filename={filename}
          isOpen={isPreviewOpen}
          url={inlineUrl}
          onOpenChange={setIsPreviewOpen}
        />
      ) : null}

      {isMp3 ? (
        <DialogAudioPreview
          blob={file}
          downloadUrl={downloadUrl}
          filename={filename}
          isOpen={isPreviewOpen}
          url={inlineUrl ?? ''}
          onOpenChange={setIsPreviewOpen}
        />
      ) : null}
    </article>
  );
}
