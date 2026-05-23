'use client';

import { Input } from '@heroui/react';
import { useEffect, useRef, useState } from 'react';
import type { BoardCardDetail } from '@/types/features/projects';

interface EditTitleProps {
  card: BoardCardDetail | null;
  cardId: number | null;
}

export function EditTitle({ card, cardId }: EditTitleProps) {
  const [title, setTitle] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const dirtyRef = useRef(false);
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
