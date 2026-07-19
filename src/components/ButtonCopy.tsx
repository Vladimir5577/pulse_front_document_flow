'use client';

import { Copy } from '@gravity-ui/icons';
import { toast } from '@/components/Toast';

import { ButtonIcon, type ButtonIconProps } from '@/components/ButtonIcon';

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
  return (
    <ButtonIcon
      label={label}
      size={size}
      variant={variant}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.(e);
      }}
      onPress={() => {
        if (!textToCopy) return;
        void navigator.clipboard.writeText(textToCopy).then(() => {
          toast.success(successMessage);
        });
      }}
      {...buttonProps}
    >
      <Copy className="size-4" />
    </ButtonIcon>
  );
}
