'use client';

import { useState } from 'react';
import { Attachments } from '@/components/Attachments';
import { isActionAllowed } from '@/features/Projects/utils/rightsUtils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  deleteBoardCardAttachment,
  kanbanAttachmentsPath,
  uploadBoardCardAttachments,
} from '@/redux/taskView/thunks/attachments';
import type { BoardCardAttachment, BoardCardDetail } from '@/types/features/projects';

interface EditAttachmentsProps {
  card: BoardCardDetail | null;
  cardId: number | null;
}

export function EditAttachments({ card, cardId }: EditAttachmentsProps) {
  const dispatch = useAppDispatch();
  const memberRole = useAppSelector((state) => state.taskView.context.memberRole);
  const canEditCard = isActionAllowed('card_edit', memberRole);
  const isArchived = card?.isArchived === true;
  const [isBusy, setIsBusy] = useState(false);

  if (cardId == null) {
    return null;
  }

  const attachments = card?.attachments ?? [];

  const handleAttachmentAdd = async (files: File[]) => {
    if (files.length === 0) return;

    setIsBusy(true);
    try {
      await dispatch(uploadBoardCardAttachments(cardId, files));
    } finally {
      setIsBusy(false);
    }
  };

  const handleAttachmentDelete = async (attachment: BoardCardAttachment) => {
    setIsBusy(true);
    try {
      await dispatch(deleteBoardCardAttachment(cardId, attachment));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div>
      <span className="text-muted mb-2 block text-xs font-medium tracking-wide uppercase">
        Вложения
      </span>
      <Attachments
        actionsDisabled={isArchived ? isBusy : isBusy || !canEditCard}
        aria-label="Вложения к описанию"
        attachments={attachments}
        fileUrl={(file, inline) =>
          `${kanbanAttachmentsPath(cardId)}/${file.id}/download${inline ? '?inline=1' : ''}`
        }
        dropzoneId={isArchived ? undefined : 'kanban-card-edit'}
        onAttachmentAdd={isArchived ? undefined : handleAttachmentAdd}
        onAttachmentDelete={isArchived ? undefined : handleAttachmentDelete}
      />
    </div>
  );
}
