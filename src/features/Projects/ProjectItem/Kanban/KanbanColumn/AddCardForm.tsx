'use client';

import { Check, Xmark } from '@gravity-ui/icons';
import { Input, Spinner } from '@heroui/react';
import { useEffect, useRef, useState } from 'react';
import { ButtonIcon } from '@/components/ButtonIcon';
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
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const shouldRefocusRef = useRef(false);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    onEmptyChange?.(title.trim().length === 0);
  }, [title, onEmptyChange]);

  // Возвращаем фокус после того, как Input снова доступен (disabled снят).
  useEffect(() => {
    if (!isSubmitting && shouldRefocusRef.current) {
      shouldRefocusRef.current = false;
      inputRef.current?.focus();
    }
  }, [isSubmitting]);

  const handleSubmit = async () => {
    const trimmed = title.trim();
    if (!trimmed || isSubmitting) return;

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
      <Input
        ref={inputRef}
        fullWidth
        variant="secondary"
        aria-label="Название задачи"
        placeholder="Название задачи"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            handleSubmit();
          }
          if (e.key === 'Escape') {
            e.preventDefault();
            onClose();
          }
        }}
        disabled={isSubmitting}
      />
      {error && <p className="text-danger text-xs">{error}</p>}
      <div className="flex items-center justify-end gap-1">
        <ButtonIcon
          label="Отменить"
          isDisabled={isSubmitting}
          size="sm"
          variant="tertiary"
          onMouseDown={preventInputBlur}
          onPress={onClose}
        >
          <Xmark className="size-4" />
        </ButtonIcon>
        <ButtonIcon
          label="Создать"
          isDisabled={!title.trim() || isSubmitting}
          size="sm"
          variant="primary"
          onMouseDown={preventInputBlur}
          onPress={() => void handleSubmit()}
        >
          {isSubmitting ? <Spinner color="current" size="sm" /> : <Check className="size-4" />}
        </ButtonIcon>
      </div>
    </div>
  );
}
