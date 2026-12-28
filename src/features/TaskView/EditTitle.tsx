'use client';

import { Check, Xmark } from '@gravity-ui/icons';
import { Label, Spinner, TextArea, TextField } from '@heroui/react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ButtonCopy } from '@/components/ButtonCopy';
import { ButtonIcon } from '@/components/ButtonIcon';
import { ButtonLink } from '@/components/ButtonLink';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { AUTOSEND_ON_BLUR_STORAGE_KEY } from '@/features/Settings/AutosendOnBlurToggle';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { updateBoardCardTitle } from '@/redux/taskView/thunks/cards';
import type { BoardCardDetail } from '@/types/features/projects';

interface EditTitleProps {
  card: BoardCardDetail | null;
  cardId: number | null;
}

function preventInputBlur(e: React.MouseEvent) {
  e.preventDefault();
}

export function EditTitle({ card, cardId }: EditTitleProps) {
  const dispatch = useAppDispatch();
  const [getAutosendOnBlur] = useLocalStorage<boolean>(AUTOSEND_ON_BLUR_STORAGE_KEY);
  const memberRole = useAppSelector((state) => state.taskView.context.memberRole);
  const isArchived = card?.isArchived === true;
  const [title, setTitle] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isTruncated, setIsTruncated] = useState(false);
  const dirtyRef = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    dirtyRef.current = false;
    setIsEditing(false);
    setIsSaving(false);
    setIsExpanded(false);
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
      requestAnimationFrame(() => {
        const textarea = textareaRef.current;
        if (!textarea || textarea.disabled) return;
        textarea.focus();
        const len = textarea.value.length;
        textarea.setSelectionRange(len, len);
      });
    }
  }, [isEditing]);

  const handleChange = (value: string) => {
    dirtyRef.current = true;
    setTitle(value);
  };

  const cancelEdit = useCallback(() => {
    if (card) setTitle(card.title);
    dirtyRef.current = false;
    setIsEditing(false);
  }, [card]);

  const trimmedTitle = title.trim();
  const isUnchanged = card != null && trimmedTitle === card.title;

  const handleSave = useCallback(async () => {
    if (cardId == null || isSaving) return;
    if (!trimmedTitle) return;

    if (isUnchanged) {
      dirtyRef.current = false;
      setIsEditing(false);
      return;
    }

    setIsSaving(true);
    try {
      await dispatch(updateBoardCardTitle(cardId, trimmedTitle));
      dirtyRef.current = false;
      setIsEditing(false);
    } finally {
      setIsSaving(false);
    }
  }, [cardId, dispatch, isSaving, isUnchanged, trimmedTitle]);

  useEffect(() => {
    if (!isEditing) return;

    const handlePointerDown = (event: PointerEvent) => {
      const container = containerRef.current;
      if (!container || container.contains(event.target as Node)) return;
      if (isSaving) return;

      const trimmed = title.trim();
      const unchanged = card != null && trimmed === card.title;

      if (getAutosendOnBlur() !== true) {
        if (!trimmed || unchanged) cancelEdit();
        return;
      }

      if (trimmed && !unchanged && cardId != null) {
        void handleSave();
        return;
      }

      cancelEdit();
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
    };
  }, [isEditing, isSaving, title, card, cardId, cancelEdit, getAutosendOnBlur, handleSave]);

  const handleStartEdit = () => {
    if (isArchived) return;
    if (!isActionAllowed('card_edit', memberRole)) {
      showRightsDeniedModal(true);
      return;
    }
    setIsEditing(true);
  };

  const displayTitle = title || card?.title || '';

  useEffect(() => {
    setIsExpanded(false);
  }, [displayTitle]);

  useLayoutEffect(() => {
    if (isEditing) return;

    if (isExpanded || !displayTitle) {
      setIsTruncated(false);
      return;
    }

    const el = textRef.current;
    if (!el) return;

    const checkTruncation = () => {
      setIsTruncated(el.scrollHeight > el.clientHeight + 1);
    };

    checkTruncation();
    const raf = requestAnimationFrame(checkTruncation);
    const observer = new ResizeObserver(checkTruncation);
    observer.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [displayTitle, isExpanded, isEditing]);

  if (isEditing) {
    return (
      <div ref={containerRef} className="flex flex-col gap-2">
        <TextField className="w-full" name="task-title">
          <Label className="sr-only">Название задачи</Label>
          <TextArea
            ref={textareaRef}
            className="field-sizing-content min-h-10 w-full text-lg font-semibold"
            disabled={isSaving}
            rows={1}
            value={title}
            variant="secondary"
            onChange={(e) => handleChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                cancelEdit();
              }
              if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey) {
                e.preventDefault();
                void handleSave();
              }
            }}
          />
        </TextField>
        <div className="flex items-center justify-end gap-1">
          <ButtonIcon
            label="Отменить"
            isDisabled={isSaving}
            size="sm"
            variant="tertiary"
            onMouseDown={preventInputBlur}
            onPress={cancelEdit}
          >
            <Xmark className="size-4" />
          </ButtonIcon>
          <ButtonIcon
            label="Сохранить"
            isDisabled={isSaving}
            size="sm"
            variant="primary"
            onMouseDown={preventInputBlur}
            onPress={() => void handleSave()}
          >
            {isSaving ? <Spinner color="current" size="sm" /> : <Check className="size-4" />}
          </ButtonIcon>
        </div>
      </div>
    );
  }

  return (
    <h2
      className={`flex w-full flex-col rounded px-1 text-start text-lg font-semibold transition-colors ${
        isArchived ? '' : 'hover:bg-default/20 cursor-text'
      }`}
      id="card-dialog-title"
      role={isArchived ? undefined : 'button'}
      tabIndex={isArchived ? undefined : 0}
      onClick={
        isArchived
          ? undefined
          : (e) => {
            if ((e.target as HTMLElement).closest('button')) return;
            handleStartEdit();
          }
      }
      onKeyDown={
        isArchived
          ? undefined
          : (e) => {
            if ((e.target as HTMLElement).closest('button')) return;
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleStartEdit();
            }
          }
      }
    >
      <span className="flex w-full min-w-0 items-start">
        <span
          ref={textRef}
          className={`min-w-0 pb-1.5 break-words whitespace-pre-wrap ${!isExpanded ? 'line-clamp-3' : ''}`}
        >
          {displayTitle}
        </span>
        <ButtonCopy
          className="text-muted ms-1 inline-flex shrink-0"
          successMessage="Название задачи скопировано"
          textToCopy={cardId != null ? `#${cardId} ${displayTitle}` : displayTitle}
        />
        {cardId != null ? <span className="text-muted/50 ms-auto ps-2 font-bold tabular-nums">#{cardId}</span> : null}
      </span>
      {(isExpanded || isTruncated) && (
        <div
          className="flex justify-end pb-1"
          role="presentation"
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          <ButtonLink onPress={() => setIsExpanded((expanded) => !expanded)}>
            {isExpanded ? 'Свернуть' : 'Показать больше'}
          </ButtonLink>
        </div>
      )}
    </h2>
  );
}
