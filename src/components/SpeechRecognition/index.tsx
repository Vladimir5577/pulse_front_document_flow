'use client';

import { Microphone } from '@gravity-ui/icons';
import { forwardRef, useImperativeHandle } from 'react';

import { ButtonIcon, type ButtonIconProps } from '@/components/ButtonIcon';

import { useSpeechRecognition } from './useSpeechRecognition';

export interface SpeechRecognitionHandle {
  stop: () => void;
}

export interface SpeechRecognitionButtonProps
  extends Pick<ButtonIconProps, 'size' | 'variant' | 'className'> {
  value: string;
  onValueChange: (value: string) => void;
  onError?: (message: string | null) => void;
  isDisabled?: boolean;
  onListeningChange?: (isListening: boolean) => void;
}

function preventInputBlur(e: React.MouseEvent) {
  e.preventDefault();
}

export const SpeechRecognitionButton = forwardRef<SpeechRecognitionHandle, SpeechRecognitionButtonProps>(
  function SpeechRecognitionButton(
    { value, onValueChange, onError, isDisabled, onListeningChange, size = 'sm', className },
    ref,
  ) {
    const { isListening, speechAvailable, stopListening, toggleListening } = useSpeechRecognition({
      value,
      onValueChange,
      onError,
      isDisabled,
      onListeningChange,
    });

    useImperativeHandle(ref, () => ({ stop: stopListening }), [stopListening]);

    const buttonLabel = isListening
      ? 'Остановить запись'
      : speechAvailable === null
        ? 'Проверка голосового ввода...'
        : speechAvailable
          ? 'Добавить голосом'
          : 'Голосовой ввод недоступен';

    return (
      <ButtonIcon
        className={className}
        label={buttonLabel}
        isDisabled={speechAvailable !== true || isDisabled}
        size={size}
        variant={isListening ? 'secondary' : 'tertiary'}
        onMouseDown={preventInputBlur}
        onPress={toggleListening}
      >
        <Microphone className={`size-4${isListening ? ' text-accent' : ''}`} />
      </ButtonIcon>
    );
  },
);
