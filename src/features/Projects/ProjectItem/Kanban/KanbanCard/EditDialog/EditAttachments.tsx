'use client';

import { useEffect, useState } from 'react';
import { Attachments } from '@/components/Attachments';
import type { BoardCardDetail } from '@/types/features/projects';

interface EditAttachmentsProps {
  card: BoardCardDetail | null;
  cardId: number | null;
}

export function EditAttachments({ card, cardId }: EditAttachmentsProps) {
  const [attachments, setAttachments] = useState(card?.attachments ?? []);

  useEffect(() => {
    console.log(card?.attachments);
    setAttachments(card?.attachments ?? []);
  }, [card, cardId]);

  if (cardId == null) {
    return null;
  }

  return (
    <div>
      <span className="text-muted mb-2 block text-xs font-medium tracking-wide uppercase">
        Вложения
      </span>
      <Attachments
        aria-label="Вложения к описанию"
        attachments={attachments}
        cardId={cardId}
        context="description"
        onAttachmentAdd={() => {}}
        onAttachmentDelete={(atm) => {
          setAttachments((prev) => prev.filter((it) => it.id !== atm.id));
        }}
      />
    </div>
  );
}
