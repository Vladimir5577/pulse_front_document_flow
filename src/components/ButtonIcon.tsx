'use client';

import type { ComponentPropsWithRef, ReactNode } from 'react';

import { Button, Tooltip } from '@heroui/react';

type ButtonProps = ComponentPropsWithRef<typeof Button>;

export interface ButtonIconProps extends Omit<ButtonProps, 'children' | 'isIconOnly'> {
  /** Accessible label AND default tooltip text. */
  label: string;
  /** Override the tooltip content if it should differ from the aria-label. */
  tooltip?: ReactNode;
  children: ReactNode;
}

/**
 * Accessibility-first wrapper around HeroUI's icon-only Button.
 *
 * Enforces the design rule that every icon-only button must carry an aria-label
 * AND be wrapped in a Tooltip. Use this everywhere an icon-only button is
 * needed so we don't rely on per-call-site discipline.
 */
export function ButtonIcon({ children, label, tooltip, isDisabled, ...buttonProps }: ButtonIconProps) {
  const button = (
    <Button isIconOnly aria-label={label} isDisabled={isDisabled} {...buttonProps}>
      {children}
    </Button>
  );

  return (
    <Tooltip delay={300}>
      {isDisabled ? <span className="inline-flex">{button}</span> : button}
      <Tooltip.Content>{tooltip ?? label}</Tooltip.Content>
    </Tooltip>
  );
}
