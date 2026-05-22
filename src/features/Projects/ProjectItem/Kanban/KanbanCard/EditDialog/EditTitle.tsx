'use client';

import { Input } from '@heroui/react';
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import type { BoardCardDetail } from '@/types/features/projects';

export interface EditTitleHandle {
  hasChanges: () => boolean;
  getValue: () => string;
  markClean: () => void;
}

interface EditTitleProps {
  ref?: Ref<EditTitleHandle>;
  card: BoardCardDetail | null;
  cardId: number | null;
  disabled?: boolean;
  /** Вызывается при смене dirty-состояния — родитель перерисовывается и опрашивает hasChanges(). */
  onHasChangesChange?: () => void;
}

export function EditTitle({ ref, card, cardId, disabled, onHasChangesChange }: EditTitleProps) {
  const [title, setTitle] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const dirtyRef = useRef(false);
  const prevHasChangesRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    dirtyRef.current = false;
    setIsEditing(false);
  }, [cardId]);

  useEffect(() => {
    if (!card) {
      setTitle('');
      return;
    }
    if (!dirtyRef.current) {
      setTitle(card.title);
    }
  }, [card]);

  useEffect(() => {
    if (isEditing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isEditing]);

  const getHasChanges = useCallback(() => {
    if (!card) return false;
    const trimmed = title.trim();
    return trimmed.length > 0 && trimmed !== card.title;
  }, [card, title]);

  const getValue = useCallback(() => title.trim(), [title]);

  const markClean = useCallback(() => {
    dirtyRef.current = false;
    setIsEditing(false);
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
    setTitle(value);
  };

  const cancelEdit = () => {
    if (card) setTitle(card.title);
    dirtyRef.current = false;
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <Input
        ref={inputRef}
        fullWidth
        aria-label="Название задачи"
        className="text-lg font-semibold"
        disabled={disabled}
        value={title}
        variant="secondary"
        onBlur={() => setIsEditing(false)}
        onChange={(e) => handleChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            setIsEditing(false);
          }
          if (e.key === 'Escape') {
            e.preventDefault();
            cancelEdit();
          }
        }}
      />
    );
  }

  return (
    <h2
      className="hover:bg-default/20 cursor-text rounded px-1 text-start text-lg font-semibold transition-colors"
      id="card-dialog-title"
      role="button"
      tabIndex={0}
      onClick={() => setIsEditing(true)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setIsEditing(true);
        }
      }}
    >
      {title || card?.title || ''}
    </h2>
  );
}
