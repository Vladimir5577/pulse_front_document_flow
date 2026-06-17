'use client';

import { Check, Microphone, Xmark } from '@gravity-ui/icons';
import { Spinner, TextArea } from '@heroui/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ButtonIcon } from '@/components/ButtonIcon';
import {
  getSpeechRecognition,
  isSpeechRecognitionSupported,
  type BrowserSpeechRecognition,
} from '@/lib/speechRecognition';
import { useAppDispatch } from '@/redux/hooks';
import { createBoardCard } from '@/redux/projects/projectsThunkCards';

interface Props {
  columnId: number;
  onClose: () => void;
  onEmptyChange?: (isEmpty: boolean) => void;
}

function preventInputBlur(e: React.MouseEvent) {
  e.preventDefault();
}

export function AddCardForm({ columnId, onClose, onEmptyChange }: Props) {
  const dispatch = useAppDispatch();
  const [title, setTitle] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [speechSupported] = useState(isSpeechRecognitionSupported);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const shouldRefocusRef = useRef(false);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const titleBeforeListenRef = useRef('');

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    onEmptyChange?.(title.trim().length === 0);
  }, [title, onEmptyChange]);

  // Возвращаем фокус после того, как поле снова доступно (disabled снят).
  useEffect(() => {
    if (!isSubmitting && shouldRefocusRef.current) {
      shouldRefocusRef.current = false;
      inputRef.current?.focus();
    }
  }, [isSubmitting]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      recognitionRef.current = null;
    };
  }, []);

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
  }, []);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
      return;
    }
    if (isSubmitting) return;

    const recognition = getSpeechRecognition();
    if (!recognition) {
      setError('Голосовой ввод не поддерживается в этом браузере');
      return;
    }

    titleBeforeListenRef.current = title;
    recognition.lang = 'ru-RU';
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let sessionTranscript = '';
      for (let i = 0; i < event.results.length; i++) {
        sessionTranscript += event.results[i]?.[0]?.transcript ?? '';
      }

      const spoken = sessionTranscript.trim();
      if (!spoken) return;

      const base = titleBeforeListenRef.current.trim();
      setTitle(base ? `${base} ${spoken}` : spoken);
    };

    recognition.onerror = (event) => {
      if (event.error === 'aborted') return;

      setError(
        event.error === 'not-allowed'
          ? 'Нет доступа к микрофону'
          : event.error === 'no-speech'
            ? 'Речь не распознана'
            : 'Не удалось распознать речь',
      );
      setIsListening(false);
      recognitionRef.current = null;
    };

    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    setError(null);
    setIsListening(true);

    try {
      recognition.start();
    } catch {
      setError('Не удалось запустить распознавание речи');
      setIsListening(false);
      recognitionRef.current = null;
    }
  }, [isListening, isSubmitting, stopListening, title]);

  const handleSubmit = async () => {
    const trimmed = title.trim();
    if (!trimmed || isSubmitting) return;

    stopListening();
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
    <div className="bg-surface mb-2 flex flex-col gap-2 rounded-lg p-2 shadow-sm">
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
              stopListening();
              return;
            }
            onClose();
          }
        }}
        disabled={isSubmitting}
      />
      {error && <p className="text-danger text-xs">{error}</p>}
      <div className="flex items-center justify-between gap-1">
        <ButtonIcon
          label={isListening ? 'Остановить запись' : 'Добавить голосом'}
          isDisabled={!speechSupported || isSubmitting}
          size="sm"
          variant={isListening ? 'secondary' : 'tertiary'}
          onMouseDown={preventInputBlur}
          onPress={toggleListening}
        >
          <Microphone className={`size-4${isListening ? ' text-accent' : ''}`} />
        </ButtonIcon>
        <div className="flex items-center gap-1">
          <ButtonIcon
            label="Отменить"
            isDisabled={isSubmitting || isListening}
            size="sm"
            variant="tertiary"
            onMouseDown={preventInputBlur}
            onPress={() => {
              stopListening();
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
