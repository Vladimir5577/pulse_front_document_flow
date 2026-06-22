'use client';

import { useState } from 'react';
import { Attachments } from '@/components/Attachments';
import { isActionAllowed } from '@/features/Projects/utils/rightsUtils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  deleteBoardCardAttachment,
  uploadBoardCardAttachments,
} from '@/redux/projects/projectsThunkAttachments';
import type { BoardCardAttachment, BoardCardDetail } from '@/types/features/projects';

interface EditAttachmentsProps {
  card: BoardCardDetail | null;
  cardId: number | null;
}

export function EditAttachments({ card, cardId }: EditAttachmentsProps) {
  const dispatch = useAppDispatch();
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const canEditCard = isActionAllowed('card_edit', memberRole);
  const [isBusy, setIsBusy] = useState(false);

  if (cardId == null) {
    return null;
  }

  const attachments = card?.attachments ?? [];

  const handleAttachmentAdd = async (files: File[]) => {
    if (files.length === 0) return;

    setIsBusy(true);
    try {
      await dispatch(uploadBoardCardAttachments(cardId, files, 'description'));
    } finally {
      setIsBusy(false);
    }
  };

  const handleAttachmentDelete = async (attachment: BoardCardAttachment) => {
    setIsBusy(true);
    try {
      await dispatch(deleteBoardCardAttachment(cardId, attachment.id));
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
        actionsDisabled={isBusy || !canEditCard}
        aria-label="Вложения к описанию"
        attachments={attachments}
        cardId={cardId}
        context="description"
        dropzoneId="kanban-card-edit"
        onAttachmentAdd={handleAttachmentAdd}
        onAttachmentDelete={handleAttachmentDelete}
      />
    </div>
  );
}
