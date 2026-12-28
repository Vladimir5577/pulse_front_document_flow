'use client';

import { Check, Xmark } from '@gravity-ui/icons';
import { Label, Spinner, TextArea, TextField } from '@heroui/react';
import { ButtonCopy } from '@/components/ButtonCopy';
import { ButtonIcon } from '@/components/ButtonIcon';
import { ButtonLink } from '@/components/ButtonLink';
import { EmojiPicker } from '@/components/EmojiPicker';
import { WikiText, wrapBareUrls } from '@/components/WikiText';
import { AUTOSEND_ON_BLUR_STORAGE_KEY } from '@/features/Settings/AutosendOnBlurToggle';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useAppDispatch } from '@/redux/hooks';
import { updateBoardCard } from '@/redux/taskView/thunks/cards';
import type { BoardCardDetail } from '@/types/features/projects';

interface EditDescriptionProps {
  card: BoardCardDetail | null;
  cardId: number | null;
}

function preventInputBlur(e: React.MouseEvent) {
  e.preventDefault();
}

export function EditDescription({ card, cardId }: EditDescriptionProps) {
  const dispatch = useAppDispatch();
  const [getAutosendOnBlur] = useLocalStorage<boolean>(AUTOSEND_ON_BLUR_STORAGE_KEY);
  const isArchived = card?.isArchived === true;
  const [description, setDescription] = useState('');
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
      setDescription('');
      return;
    }
    if (!dirtyRef.current) {
      setDescription(card.description ?? '');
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
        textarea.scrollTop = textarea.scrollHeight;
      });
    }
  }, [isEditing]);

  const handleChange = (value: string) => {
    dirtyRef.current = true;
    setDescription(value);
  };

  const cancelEdit = useCallback(() => {
    if (card) setDescription(card.description ?? '');
    dirtyRef.current = false;
    setIsEditing(false);
  }, [card]);

  const isUnchanged = card != null && description === (card.description ?? '');

  const handleSave = useCallback(async () => {
    if (cardId == null || isSaving) return;

    if (isUnchanged) {
      dirtyRef.current = false;
      setIsEditing(false);
      return;
    }

    setIsSaving(true);
    try {
      await dispatch(
        updateBoardCard(cardId, {
          description: description.length > 0 ? wrapBareUrls(description) : null,
        }),
      );
      dirtyRef.current = false;
      setIsEditing(false);
    } finally {
      setIsSaving(false);
    }
  }, [cardId, description, dispatch, isSaving, isUnchanged]);

  useEffect(() => {
    if (!isEditing) return;

    const handlePointerDown = (event: PointerEvent) => {
      const container = containerRef.current;
      if (!container || container.contains(event.target as Node)) return;
      // Пикер смайликов рендерится в портале — клик по нему не должен сохранять/закрывать редактор.
      if (event.target instanceof Element && event.target.closest('[data-emoji-picker]')) return;
      if (isSaving) return;

      const unchanged = card != null && description === (card.description ?? '');

      if (getAutosendOnBlur() !== true) {
        if (unchanged) cancelEdit();
        return;
      }

      if (!unchanged && cardId != null) {
        void handleSave();
        return;
      }

      cancelEdit();
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
    };
  }, [isEditing, isSaving, description, card, cardId, cancelEdit, getAutosendOnBlur, handleSave]);

  const displayText = description || card?.description || '';

  useEffect(() => {
    setIsExpanded(false);
  }, [displayText]);

  useLayoutEffect(() => {
    if (isEditing) return;

    if (isExpanded || !displayText) {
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
  }, [displayText, isExpanded, isEditing]);

  if (isEditing) {
    return (
      <div ref={containerRef} className="flex flex-col gap-2">
        <TextField className="w-full" name="task-description">
          <Label className="sr-only">Описание задачи</Label>
          <TextArea
            ref={textareaRef}
            className="min-h-[200px] w-full"
            disabled={isSaving}
            placeholder="Введите описание задачи…"
            rows={12}
            value={description}
            variant="secondary"
            onChange={(e) => handleChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                cancelEdit();
                return;
              }
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || e.shiftKey)) {
                e.preventDefault();
                void handleSave();
              }
            }}
          />
        </TextField>
        <div className="flex items-center justify-between gap-1">
          <EmojiPicker
            isDisabled={isSaving}
            placement="top start"
            textareaRef={textareaRef}
            onChange={handleChange}
          />
          <div className="flex items-center gap-1">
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
      </div>
    );
  }

  return (
    <div
      className={`group w-full min-h-[120px] rounded py-1 text-start text-sm transition-colors ${
        isArchived ? '' : 'cursor-text'
      }`}
      role={isArchived ? undefined : 'button'}
      tabIndex={isArchived ? undefined : 0}
      onClick={isArchived ? undefined : () => setIsEditing(true)}
      onKeyDown={
        isArchived
          ? undefined
          : (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setIsEditing(true);
            }
          }
      }
    >
      <div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-x-1.5 gap-y-1">
        {displayText ? (
          <>
            <span
              ref={textRef}
              className={`min-w-0 break-words whitespace-pre-wrap ${!isExpanded ? 'line-clamp-[10]' : ''}`}
            >
              <WikiText text={displayText} />
            </span>
            <ButtonCopy
              className="text-muted mt-0.5 shrink-0 justify-self-end opacity-0 transition-opacity group-hover:opacity-100"
              successMessage="Описание задачи скопировано"
              textToCopy={displayText}
            />
            {(isExpanded || isTruncated) && (
              <div
                className="col-span-2 flex justify-end"
                role="presentation"
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
              >
                <ButtonLink onPress={() => setIsExpanded((expanded) => !expanded)}>
                  {isExpanded ? 'Свернуть' : 'Показать больше'}
                </ButtonLink>
              </div>
            )}
          </>
        ) : (
          <>
            <span className="text-muted min-w-0">Нет описания</span>
            <ButtonCopy
              className="text-muted mt-0.5 shrink-0 justify-self-end opacity-0 transition-opacity group-hover:opacity-100"
              successMessage="Описание задачи скопировано"
              textToCopy={displayText}
            />
          </>
        )}
      </div>
    </div>
  );
}
