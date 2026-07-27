'use client';

import { CheckDouble, Copy } from '@gravity-ui/icons';
import { useEffect, useRef, useState } from 'react';

import { toast } from '@/components/Toast';
import { ButtonIcon, type ButtonIconProps } from '@/components/ButtonIcon';

const COPIED_RESET_MS = 2000;

export interface ButtonCopyProps extends Omit<ButtonIconProps, 'children' | 'label' | 'onPress'> {
  textToCopy: string;
  successMessage: string;
  label?: string;
}

export function ButtonCopy({
  textToCopy,
  successMessage,
  label = 'Копировать',
  onClick,
  size = 'sm',
  variant = 'tertiary',
  ...buttonProps
}: ButtonCopyProps) {
  const [copied, setCopied] = useState(false);
  const resetTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimeoutRef.current != null) {
        window.clearTimeout(resetTimeoutRef.current);
      }
    };
  }, []);

  return (
    <ButtonIcon
      label={copied ? 'Скопировано' : label}
      size={size}
      variant={variant}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.(e);
      }}
      onPress={() => {
        if (!textToCopy) return;
        void navigator.clipboard.writeText(textToCopy).then(
          () => {
            toast.success(successMessage);
            setCopied(true);
            if (resetTimeoutRef.current != null) {
              window.clearTimeout(resetTimeoutRef.current);
            }
            resetTimeoutRef.current = window.setTimeout(() => {
              setCopied(false);
              resetTimeoutRef.current = null;
            }, COPIED_RESET_MS);
          },
          () => {
            toast.error('Не удалось скопировать');
          },
        );
      }}
      {...buttonProps}
    >
      {copied ? (
        <CheckDouble className="text-success size-4" />
      ) : (
        <Copy className="size-4" />
      )}
    </ButtonIcon>
  );
}
