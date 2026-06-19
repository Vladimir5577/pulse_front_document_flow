'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  checkSpeechRecognitionAvailable,
  getInitialSpeechAvailable,
  getSpeechRecognition,
  type BrowserSpeechRecognition,
} from './utils';

interface UseSpeechRecognitionOptions {
  value: string;
  onValueChange: (value: string) => void;
  onError?: (message: string | null) => void;
  isDisabled?: boolean;
  onListeningChange?: (isListening: boolean) => void;
}

export function useSpeechRecognition({
  value,
  onValueChange,
  onError,
  isDisabled = false,
  onListeningChange,
}: UseSpeechRecognitionOptions) {
  const [isListening, setIsListening] = useState(false);
  const [speechAvailable, setSpeechAvailable] = useState<boolean | null>(getInitialSpeechAvailable);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const valueBeforeListenRef = useRef('');

  const setListening = useCallback(
    (listening: boolean) => {
      setIsListening(listening);
      onListeningChange?.(listening);
    },
    [onListeningChange],
  );

  useEffect(() => {
    if (speechAvailable !== null) return;

    let cancelled = false;

    void checkSpeechRecognitionAvailable().then((available) => {
      if (!cancelled) setSpeechAvailable(available);
    });

    return () => {
      cancelled = true;
    };
  }, [speechAvailable]);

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
    if (isDisabled || speechAvailable !== true) return;

    const recognition = getSpeechRecognition();
    if (!recognition) {
      onError?.('Голосовой ввод не поддерживается в этом браузере');
      return;
    }

    valueBeforeListenRef.current = value;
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

      const base = valueBeforeListenRef.current.trim();
      onValueChange(base ? `${base} ${spoken}` : spoken);
    };

    recognition.onerror = (event) => {
      if (event.error === 'aborted') return;

      onError?.(
        event.error === 'not-allowed'
          ? 'Нет доступа к микрофону'
          : event.error === 'no-speech'
            ? 'Речь не распознана'
            : event.error === 'network'
              ? 'Голосовой ввод недоступен. Возможно, требуется VPN и браузер Chrome.'
              : 'Не удалось распознать речь',
      );
      setListening(false);
      recognitionRef.current = null;
    };

    recognition.onend = () => {
      setListening(false);
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    onError?.(null);
    setListening(true);

    try {
      recognition.start();
    } catch {
      onError?.('Не удалось запустить распознавание речи');
      setListening(false);
      recognitionRef.current = null;
    }
  }, [isDisabled, isListening, onError, onValueChange, setListening, speechAvailable, stopListening, value]);

  return {
    isListening,
    speechAvailable,
    stopListening,
    toggleListening,
  };
}
