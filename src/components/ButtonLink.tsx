'use client';

import { Button, type ButtonProps } from '@heroui/react';
import { cn } from '@/lib/utils';

const buttonLinkBaseClassName =
  'h-auto min-h-0 bg-transparent px-0 text-sm font-normal underline-offset-2 hover:bg-transparent hover:underline';

const buttonLinkVariantClassName: Partial<Record<NonNullable<ButtonProps['variant']>, string>> = {
  ghost: 'text-accent',
  danger: 'text-danger hover:text-danger',
};

export function ButtonLink({ className, size = 'sm', variant = 'ghost', ...props }: ButtonProps) {
  return (
    <Button
      className={cn(
        buttonLinkBaseClassName,
        buttonLinkVariantClassName[variant] ?? 'text-accent',
        className,
      )}
      size={size}
      variant={variant}
      {...props}
    />
  );
}
