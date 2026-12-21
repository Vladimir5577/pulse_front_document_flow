'use client';

import { useCallback, useMemo, useState } from 'react';
import {
  DialogFilesPreviewer,
  type PreviewFileItem,
} from '@/components/DialogFilesPreviewer';
import { toast } from '@/components/Toast';
import type { BoardCardAttachment } from '@/types/features/projects';
import { AttachmentAddZone } from './AttachmentAddZone';
import { AttachmentDropzoneOverlay } from './AttachmentDropzoneOverlay';
import { AttachmentFile } from './AttachmentFile';
import { useAttachmentDropzone } from './hooks/useAttachmentDropzone';

export { useAttachmentDropzone } from './hooks/useAttachmentDropzone';
export { AttachmentAddZone } from './AttachmentAddZone';
export { AttachmentDropzoneOverlay } from './AttachmentDropzoneOverlay';
import {
  getAttachmentPreviewKind,
  getOversizedAttachmentFiles,
  sortAttachmentsNewestFirst,
} from './utils';

export {
  getAttachmentPreviewKind,
  getAttachmentSourcePath,
  getOversizedAttachmentFiles,
  isDocxAttachment,
  isImageAttachment,
  isMp3Attachment,
  isPdfAttachment,
  isPptxAttachment,
  MAX_ATTACHMENT_FILE_SIZE_BYTES,
  setAttachmentSourcePath,
  sortAttachmentsNewestFirst,
} from './utils';

export type AttachmentsProps = {
  /** Готовый адрес файла. Компонент его не собирает. */
  fileUrl: (attachment: BoardCardAttachment, inline?: boolean) => string;
  attachments: BoardCardAttachment[];
  /** id контейнера, на который вешается drag-and-drop загрузка. */
  dropzoneId?: string;
  emptyLabel?: string;
  'aria-label'?: string;
  className?: string;
  onAttachmentAdd?: (files: File[]) => void | Promise<void>;
  onAttachmentDelete?: (attachment: BoardCardAttachment) => void | Promise<void>;
  /** Блокирует кнопки добавления и удаления (например во время запроса). */
  actionsDisabled?: boolean;
};

export function Attachments({
  fileUrl,
  attachments,
  dropzoneId,
  emptyLabel = 'Нет вложений.',
  'aria-label': ariaLabel = 'Вложения',
  className,
  onAttachmentAdd,
  onAttachmentDelete,
  actionsDisabled,
}: AttachmentsProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [previewAttachmentId, setPreviewAttachmentId] = useState<number | null>(null);

  const handleAttachmentAdd = useCallback(
    async (files: File[]) => {
      if (!onAttachmentAdd || files.length === 0) {
        return;
      }

      const oversizedFiles = getOversizedAttachmentFiles(files);
      if (oversizedFiles.length > 0) {
        const names = oversizedFiles.map((file) => `«${file.name}»`).join(', ');
        toast.error('Файл слишком большой', {
          description:
            oversizedFiles.length === 1
              ? `${names} больше 100 МБ. Загрузка отменена.`
              : `${names} больше 100 МБ. Загрузка всех файлов отменена.`,
        });
        return;
      }

      setIsUploading(true);
      try {
        await onAttachmentAdd(files);
      } finally {
        setIsUploading(false);
      }
    },
    [onAttachmentAdd],
  );

  const dropzoneRect = useAttachmentDropzone(
    dropzoneId,
    onAttachmentAdd ? handleAttachmentAdd : undefined,
    actionsDisabled || isUploading,
  );

  const items = useMemo(() => sortAttachmentsNewestFirst(attachments), [attachments]);

  const previewEntries = useMemo(
    () =>
      items.map((attachment) => ({
        id: attachment.id,
        item: {
          id: attachment.id,
          kind: getAttachmentPreviewKind(attachment),
          filename: attachment.filename,
          url: fileUrl(attachment, true),
          downloadUrl: fileUrl(attachment),
        } satisfies PreviewFileItem,
      })),
    [fileUrl, items],
  );

  const activePreviewIndex =
    previewAttachmentId != null
      ? previewEntries.findIndex((entry) => entry.id === previewAttachmentId)
      : -1;

  const showEmptyLabel = items.length === 0 && !onAttachmentAdd;

  return (
    <>
      <AttachmentDropzoneOverlay dropzoneRect={dropzoneRect} />

      <div className={className} aria-label={ariaLabel}>
        <div className="flex flex-col gap-2">
          {showEmptyLabel ? <p className="text-muted text-sm">{emptyLabel}</p> : null}

          {items.length > 0 ? (
            <div className="flex flex-wrap gap-3">
              {items.map((attachment) => (
                <AttachmentFile
                  key={attachment.id}
                  actionsDisabled={actionsDisabled}
                  attachment={attachment}
                  downloadUrl={fileUrl(attachment)}
                  inlineUrl={fileUrl(attachment, true)}
                  onAttachmentDelete={onAttachmentDelete}
                  onPreview={() => setPreviewAttachmentId(attachment.id)}
                />
              ))}
            </div>
          ) : null}

          {onAttachmentAdd ? (
            <AttachmentAddZone
              disabled={actionsDisabled || isUploading}
              isUploading={isUploading}
              onAttachmentAdd={handleAttachmentAdd}
            />
          ) : null}
        </div>
      </div>

      {activePreviewIndex >= 0 ? (
        <DialogFilesPreviewer
          activeIndex={activePreviewIndex}
          files={previewEntries.map((entry) => entry.item)}
          isOpen
          onActiveIndexChange={(nextIndex) => {
            const next = previewEntries[nextIndex];
            if (next) setPreviewAttachmentId(next.id);
          }}
          onOpenChange={(open) => {
            if (!open) setPreviewAttachmentId(null);
          }}
        />
      ) : null}
    </>
  );
}
