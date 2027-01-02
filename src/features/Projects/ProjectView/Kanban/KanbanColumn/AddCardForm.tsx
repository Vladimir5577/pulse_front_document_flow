'use client';

import { Check, Xmark } from '@gravity-ui/icons';
import { Spinner, TextArea } from '@heroui/react';
import { useEffect, useRef, useState } from 'react';
import { ButtonIcon } from '@/components/ButtonIcon';
import { SpeechRecognitionButton, type SpeechRecognitionHandle } from '@/components/SpeechRecognition';
import { toast } from '@/components/Toast';
import { AUTOSEND_ON_BLUR_STORAGE_KEY } from '@/features/Settings/AutosendOnBlurToggle';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useAppDispatch } from '@/redux/hooks';
import { createBoardCard } from '@/redux/taskView/thunks/cards';

interface Props {
  columnId: number;
  onClose: () => void;
}

function preventInputBlur(e: React.MouseEvent) {
  e.preventDefault();
}

export function AddCardForm({ columnId, onClose }: Props) {
  const dispatch = useAppDispatch();
  const [getAutosendOnBlur] = useLocalStorage<boolean>(AUTOSEND_ON_BLUR_STORAGE_KEY);
  const [title, setTitle] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const speechRef = useRef<SpeechRecognitionHandle>(null);
  const shouldRefocusRef = useRef(false);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    let cancelled = false;

    // click (не pointerdown): иначе sync-unmount в capture съедает клик по стикеру и т.п.
    const handleOutsideClick = (event: MouseEvent) => {
      const container = containerRef.current;
      if (!container || container.contains(event.target as Node)) return;
      if (isSubmitting) return;

      // capture + defer: цель успевает обработать click (в т.ч. со stopPropagation)
      window.setTimeout(() => {
        if (cancelled) return;

        const trimmed = title.trim();
        if (getAutosendOnBlur() !== true) {
          if (isListening) {
            speechRef.current?.stop();
            return;
          }
          if (!trimmed) onClose();
          return;
        }

        if (trimmed) {
          speechRef.current?.stop();
          // Форма уже закрыта — об ошибке сообщаем тостом, иначе текст теряется молча.
          dispatch(createBoardCard(columnId, trimmed)).catch(() => {
            toast.error('Не удалось создать задачу');
          });
          onClose();
          return;
        }

        if (isListening) {
          speechRef.current?.stop();
          return;
        }

        onClose();
      }, 0);
    };

    document.addEventListener('click', handleOutsideClick, true);
    return () => {
      cancelled = true;
      document.removeEventListener('click', handleOutsideClick, true);
    };
  }, [title, isSubmitting, isListening, onClose, columnId, dispatch, getAutosendOnBlur]);

  // Возвращаем фокус после того, как поле снова доступно (disabled снят).
  useEffect(() => {
    if (!isSubmitting && shouldRefocusRef.current) {
      shouldRefocusRef.current = false;
      inputRef.current?.focus();
    }
  }, [isSubmitting]);

  const handleSubmit = async () => {
    const trimmed = title.trim();
    if (!trimmed || isSubmitting) return;

    speechRef.current?.stop();
    setIsSubmitting(true);
    setError(null);
    try {
      await dispatch(createBoardCard(columnId, trimmed));
      setTitle('');
      shouldRefocusRef.current = true;
      setIsSubmitting(false);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Не удалось создать задачу');
      setIsSubmitting(false);
    }
  };

  return (
    <div ref={containerRef} className="bg-surface mb-2 flex flex-col gap-2 rounded-lg p-2 shadow-surface">
      <TextArea
        ref={inputRef}
        fullWidth
        variant="secondary"
        className="field-sizing-content resize-none"
        rows={1}
        aria-label="Название задачи"
        placeholder="Название задачи"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSubmit();
          }
          if (e.key === 'Escape') {
            e.preventDefault();
            if (isListening) {
              speechRef.current?.stop();
              return;
            }
            onClose();
          }
        }}
        disabled={isSubmitting}
      />
      {error && <p className="text-danger text-xs">{error}</p>}
      <div className="flex items-center justify-between gap-1">
        <SpeechRecognitionButton
          ref={speechRef}
          value={title}
          onValueChange={setTitle}
          onError={setError}
          isDisabled={isSubmitting}
          onListeningChange={setIsListening}
        />
        <div className="flex items-center gap-1">
          <ButtonIcon
            label="Отменить"
            isDisabled={isSubmitting || isListening}
            size="sm"
            variant="tertiary"
            onMouseDown={preventInputBlur}
            onPress={() => {
              speechRef.current?.stop();
              onClose();
            }}
          >
            <Xmark className="size-4" />
          </ButtonIcon>
          <ButtonIcon
            label="Создать"
            isDisabled={!title.trim() || isSubmitting || isListening}
            size="sm"
            variant="primary"
            onMouseDown={preventInputBlur}
            onPress={() => void handleSubmit()}
          >
            {isSubmitting ? <Spinner color="current" size="sm" /> : <Check className="size-4" />}
          </ButtonIcon>
        </div>
      </div>
    </div>
  );
}