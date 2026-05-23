'use client';

import { Label, TextArea, TextField } from '@heroui/react';
import { useEffect, useRef, useState } from 'react';
import { Attachments } from '@/components/Attachments';
import type { BoardCardDetail } from '@/types/features/projects';

interface EditDescriptionProps {
  card: BoardCardDetail | null;
  cardId: number | null;
}

export function EditDescription({ card, cardId }: EditDescriptionProps) {
  const [description, setDescription] = useState('');
  const dirtyRef = useRef(false);

  useEffect(() => {
    dirtyRef.current = false;
  }, [cardId]);

  useEffect(() => {
    if (!card) {
      setDescription('');
      return;
    }
    if (!dirtyRef.current) {
      setDescription(card.description ?? '');
    }
  }, [card]);

  const handleChange = (value: string) => {
    dirtyRef.current = true;
    setDescription(value);
  };

  const [descriptionAttachments, setDescriptionAttachments] = useState(card?.attachments ?? []);

  return (
    <div className="flex flex-col gap-4">
      <TextField className="w-full" name="task-description">
        <Label className="sr-only">Описание задачи</Label>
        <TextArea
          className="min-h-[200px] w-full"
          placeholder="Введите описание задачи…"
          rows={12}
          value={description}
          variant="secondary"
          onChange={(e) => handleChange(e.target.value)}
        />
      </TextField>

      {/* TODO: remove dependency from cardId */}
      {cardId != null && (
        <div>
          <span className="text-muted mb-2 block text-xs font-medium tracking-wide uppercase">
            Вложения
          </span>
          <Attachments
            aria-label="Вложения к описанию"
            attachments={descriptionAttachments}
            onAttachmentDelete={(atm) => {
              setDescriptionAttachments(
                descriptionAttachments.filter(it => it.id !== atm.id)
              );
            }}
            onAttachmentAdd={() => {

            }}
            cardId={cardId}
            context="description"
          />
        </div>
      )}
    </div>
  );
}
