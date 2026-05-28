'use client';

import { ChevronLeft, ChevronRight } from '@gravity-ui/icons';
import { Button, Tooltip } from '@heroui/react';

export function ColumnMoveButtons({
  canMoveLeft,
  canMoveRight,
  onMoveLeft,
  onMoveRight,
}: {
  canMoveLeft: boolean;
  canMoveRight: boolean;
  onMoveLeft: () => void;
  onMoveRight: () => void;
}) {
  if (!canMoveLeft && !canMoveRight) {
    return null;
  }

  return (
    <div
      className="pointer-events-none absolute inset-x-0 top-0 z-10 flex h-5 items-center justify-between opacity-0 transition-opacity duration-150 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100"
      aria-hidden={!canMoveLeft && !canMoveRight}
    >
      {canMoveLeft ? (
        <Tooltip delay={300}>
          <Button
            isIconOnly
            aria-label="Переместить колонку влево"
            size="sm"
            variant="ghost"
            className="text-muted/50 hover:text-muted/80 h-5 w-5 min-w-5 p-0"
            onPress={onMoveLeft}
          >
            <ChevronLeft className="size-3.5 stroke-[1.25]" />
          </Button>
        </Tooltip>
      ) : (
        <span className="h-5 w-5 shrink-0" />
      )}
      {canMoveRight ? (
        <Tooltip delay={300}>
          <Button
            isIconOnly
            aria-label="Переместить колонку вправо"
            size="sm"
            variant="ghost"
            className="text-muted/50 hover:text-muted/80 h-5 w-5 min-w-5 p-0"
            onPress={onMoveRight}
          >
            <ChevronRight className="size-3.5 stroke-[1.25]" />
          </Button>
        </Tooltip>
      ) : (
        <span className="h-5 w-5 shrink-0" />
      )}
    </div>
  );
}
