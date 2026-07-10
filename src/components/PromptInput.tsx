'use client';

import { ArrowUp } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import { useCallback, useRef } from 'react';

interface PromptInputProps {
  value: string;
  onValueChange: (value: string) => void;
  onSubmit: () => void;
  isDisabled?: boolean;
  isSubmitting?: boolean;
  placeholder?: string;
}

const MAX_TEXTAREA_HEIGHT = 160;

// Локальная визуальная реализация HeroUI Pro "Prompt Input" (layout="inline").
// В установленной версии @heroui-pro/react beta.3 компонент отсутствует.
export function PromptInput({
  value,
  onValueChange,
  onSubmit,
  isDisabled = false,
  isSubmitting = false,
  placeholder = 'Написать комментарий...',
}: PromptInputProps) {
  const textAreaRef = useRef<HTMLTextAreaElement>(null);
  const canSubmit = value.trim().length > 0 && !isDisabled && !isSubmitting;

  const autosize = useCallback(() => {
    const element = textAreaRef.current;
    if (!element) return;
    element.style.height = 'auto';
    element.style.height = `${Math.min(element.scrollHeight, MAX_TEXTAREA_HEIGHT)}px`;
  }, []);

  return (
    <div className="prompt-input prompt-input__shell border-default-200 bg-surface focus-within:border-accent flex items-end gap-2 rounded-2xl border px-3 py-2 transition-colors">
      <textarea
        ref={textAreaRef}
        className="prompt-input__textarea text-foreground placeholder:text-muted max-h-40 min-h-6 w-full flex-1 resize-none bg-transparent py-1 text-sm outline-none"
        rows={1}
        value={value}
        placeholder={placeholder}
        disabled={isDisabled}
        onChange={(event) => {
          onValueChange(event.target.value);
          autosize();
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            if (canSubmit) {
              onSubmit();
            }
          }
        }}
      />
      <Button
        isIconOnly
        aria-label="Отправить комментарий"
        className="prompt-input__send shrink-0"
        size="sm"
        variant="primary"
        isDisabled={!canSubmit}
        onPress={onSubmit}
      >
        {isSubmitting ? <Spinner size="sm" /> : <ArrowUp className="size-4" />}
      </Button>
    </div>
  );
}
