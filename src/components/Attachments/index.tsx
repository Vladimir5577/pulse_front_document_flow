'use client';

import { useCallback, useMemo, useState } from 'react';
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
  filterAttachmentsByContext,
  getOversizedAttachmentFiles,
  sortAttachmentsNewestFirst,
} from './utils';

export {
  downloadKanbanAttachment,
  filterAttachmentsByContext,
  getOversizedAttachmentFiles,
  isDocxAttachment,
  isImageAttachment,
  isMp3Attachment,
  isPdfAttachment,
  MAX_ATTACHMENT_FILE_SIZE_BYTES,
  sortAttachmentsNewestFirst,
} from './utils';

export type AttachmentsProps = {
  cardId: number;
  attachments: BoardCardAttachment[];
  /** Фильтр по `context` (например `description`, `chat`). Без значения — все вложения. */
  context?: string;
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
  cardId,
  attachments,
  context,
  dropzoneId,
  emptyLabel = 'Нет вложений.',
  'aria-label': ariaLabel = 'Вложения',
  className,
  onAttachmentAdd,
  onAttachmentDelete,
  actionsDisabled,
}: AttachmentsProps) {
  const [isUploading, setIsUploading] = useState(false);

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
              ? `${names} больше 50 МБ. Загрузка отменена.`
              : `${names} больше 50 МБ. Загрузка всех файлов отменена.`,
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

  const items = useMemo(
    () => sortAttachmentsNewestFirst(filterAttachmentsByContext(attachments, context)),
    [attachments, context],
  );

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
                  cardId={cardId}
                  onAttachmentDelete={onAttachmentDelete}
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
    </>
  );
}
