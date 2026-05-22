'use client';

import { useMemo } from 'react';
import type { BoardCardAttachment } from '@/types/features/projects';
import { AttachmentAddZone } from './AttachmentAddZone';
import { AttachmentFileRow } from './AttachmentFileRow';
import { AttachmentImagePreview } from './AttachmentImagePreview';
import {
  filterAttachmentsByContext,
  isImageAttachment,
  sortAttachmentsNewestFirst,
} from './utils';

export {
  filterAttachmentsByContext,
  getAttachmentPreviewSrc,
  isImageAttachment,
  kanbanAttachmentDownloadUrl,
  resolveBackendUrl,
  sortAttachmentsNewestFirst,
} from './utils';

export type AttachmentsProps = {
  cardId: number;
  attachments: BoardCardAttachment[];
  /** Фильтр по `context` (например `description`, `chat`). Без значения — все вложения. */
  context?: string;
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
  emptyLabel = 'Нет вложений.',
  'aria-label': ariaLabel = 'Вложения',
  className,
  onAttachmentAdd,
  onAttachmentDelete,
  actionsDisabled,
}: AttachmentsProps) {
  const items = useMemo(
    () => sortAttachmentsNewestFirst(filterAttachmentsByContext(attachments, context)),
    [attachments, context],
  );

  const showEmptyLabel = items.length === 0 && !onAttachmentAdd;

  return (
    <div className={className} aria-label={ariaLabel}>
      <div className="flex flex-col">
        {showEmptyLabel ? <p className="text-muted text-sm">{emptyLabel}</p> : null}

        {items.map((attachment) => (
          <div key={attachment.id}>
            {isImageAttachment(attachment) ? (
              <AttachmentImagePreview
                actionsDisabled={actionsDisabled}
                attachment={attachment}
                cardId={cardId}
                onAttachmentDelete={onAttachmentDelete}
              />
            ) : (
              <AttachmentFileRow
                actionsDisabled={actionsDisabled}
                attachment={attachment}
                cardId={cardId}
                onAttachmentDelete={onAttachmentDelete}
              />
            )}
          </div>
        ))}

        {onAttachmentAdd ? (
          <AttachmentAddZone disabled={actionsDisabled} onAttachmentAdd={onAttachmentAdd} />
        ) : null}
      </div>
    </div>
  );
}
