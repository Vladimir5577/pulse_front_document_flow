'use client';

import { Button, Tooltip } from '@heroui/react';
import React from 'react';

interface ToggleIconedOption {
  icon: React.ElementType;
  value: string;
  tooltip: string;
}

interface ToggleIconedProps {
  options: [ToggleIconedOption, ToggleIconedOption];
  value: string;
  onValueChange: (newValue: string) => void;
  ariaLabel: string;
}

export function ToggleIconed({
  options,
  value,
  onValueChange,
  ariaLabel,
}: ToggleIconedProps) {
  const [firstOption, secondOption] = options;
  const isSecondOptionSelected = value === secondOption.value;

  const toggleValue = () => {
    const newValue = isSecondOptionSelected ? firstOption.value : secondOption.value;
    onValueChange(newValue);
  };

  return (
    <Button
      aria-label={ariaLabel}
      className="h-9 min-w-0 rounded-full px-1"
      size="sm"
      variant="tertiary"
      onPress={toggleValue}
    >
      <span className="bg-default text-default-foreground relative flex h-7 w-16 items-center rounded-full px-1">
        <span
          className={`bg-surface absolute top-1/2 size-6 -translate-y-1/2 rounded-full shadow-field transition-transform ${
            isSecondOptionSelected ? 'translate-x-8' : 'translate-x-0'
          }`}
        />
        <span className="relative z-10 flex w-full items-center justify-between px-1.5">
          <Tooltip>
            <Tooltip.Trigger>
              <span className="inline-flex">
                <firstOption.icon className="size-4" />
              </span>
            </Tooltip.Trigger>
            <Tooltip.Content>{firstOption.tooltip}</Tooltip.Content>
          </Tooltip>
          <Tooltip>
            <Tooltip.Trigger>
              <span className="inline-flex">
                <secondOption.icon className="size-4" />
              </span>
            </Tooltip.Trigger>
            <Tooltip.Content>{secondOption.tooltip}</Tooltip.Content>
          </Tooltip>
        </span>
      </span>
    </Button>
  );
}
