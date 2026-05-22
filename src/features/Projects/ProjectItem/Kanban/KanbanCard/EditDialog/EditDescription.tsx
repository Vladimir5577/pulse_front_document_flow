'use client';

import { Label, TextArea, TextField } from '@heroui/react';
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Attachments } from '@/components/Attachments';
import type { BoardCardDetail } from '@/types/features/projects';

export interface EditDescriptionHandle {
  hasChanges: () => boolean;
  getValue: () => string | null;
  markClean: () => void;
}

interface EditDescriptionProps {
  ref?: Ref<EditDescriptionHandle>;
  card: BoardCardDetail | null;
  cardId: number | null;
  /** Вызывается при смене dirty-состояния — родитель перерисовывается и опрашивает hasChanges(). */
  onHasChangesChange?: () => void;
}

export function EditDescription({ ref, card, cardId, onHasChangesChange }: EditDescriptionProps) {
  const [description, setDescription] = useState('');
  const dirtyRef = useRef(false);
  const prevHasChangesRef = useRef(false);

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

  const getHasChanges = useCallback(() => {
    if (!card) return false;
    return description.trim() !== (card.description?.trim() ?? '');
  }, [card, description]);

  const getValue = useCallback(() => {
    const trimmed = description.trim();
    return trimmed.length > 0 ? trimmed : null;
  }, [description]);

  const markClean = useCallback(() => {
    dirtyRef.current = false;
  }, []);

  useImperativeHandle(ref, () => ({ hasChanges: getHasChanges, getValue, markClean }), [
    getHasChanges,
    getValue,
    markClean,
  ]);

  useEffect(() => {
    const hasChanges = getHasChanges();
    if (hasChanges !== prevHasChangesRef.current) {
      prevHasChangesRef.current = hasChanges;
      onHasChangesChange?.();
    }
  }, [getHasChanges, onHasChangesChange]);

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
