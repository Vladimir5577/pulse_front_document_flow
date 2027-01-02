'use client';

import { ChevronDown, ChevronUp } from '@gravity-ui/icons';
import { Button, CloseButton, Tooltip } from '@heroui/react';

import { cn } from '@/lib/utils';

type TourWidgetHeaderControlsProps = {
  className?: string;
  isMinimized: boolean;
  onToggleMinimized: () => void;
  onClose: () => void;
};

export function TourWidgetHeaderControls({
  className,
  isMinimized,
  onToggleMinimized,
  onClose,
}: TourWidgetHeaderControlsProps) {
  const MinimizeIcon = isMinimized ? ChevronUp : ChevronDown;
  const minimizeLabel = isMinimized ? 'Развернуть' : 'Свернуть';

  return (
    <div
      className={cn(
        'bg-default/70 ring-border/50 flex shrink-0 items-center rounded-lg p-0.5 shadow-surface ring-1',
        className,
      )}
    >
      <Tooltip delay={300}>
        <Button
          isIconOnly
          aria-label={minimizeLabel}
          className="text-muted hover:bg-default-hover hover:text-foreground size-6 min-w-6 rounded-md"
          size="sm"
          variant="ghost"
          onPress={onToggleMinimized}
        >
          <MinimizeIcon className="size-3.5" />
        </Button>
        <Tooltip.Content showArrow={false}>{minimizeLabel}</Tooltip.Content>
      </Tooltip>
      <span aria-hidden className="bg-border/60 mx-0.5 h-3.5 w-px shrink-0" />
      <Tooltip delay={300}>
        <CloseButton
          aria-label="Выключить обучение"
          className="size-6 min-w-6 rounded-md"
          onPress={onClose}
        />
        <Tooltip.Content showArrow={false}>Закрыть</Tooltip.Content>
      </Tooltip>
    </div>
  );
}
