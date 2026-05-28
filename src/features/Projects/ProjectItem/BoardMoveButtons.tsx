'use client';

import { ChevronLeft, ChevronRight } from '@gravity-ui/icons';
import { Button, Tooltip } from '@heroui/react';

interface Props {
  canMoveLeft: boolean;
  canMoveRight: boolean;
  onMoveLeft: () => void;
  onMoveRight: () => void;
}

export function BoardMoveButtons({
  canMoveLeft,
  canMoveRight,
  onMoveLeft,
  onMoveRight,
}: Props) {
  return (
    <div className="pointer-events-none absolute inset-y-0 -left-5 -right-5 z-10 flex items-center justify-between opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
      {canMoveLeft ? (
        <Tooltip delay={300}>
          <Button
            isIconOnly
            size="sm"
            variant="ghost"
            aria-label="Переместить доску влево"
            className="pointer-events-auto text-muted/50 hover:text-muted/80 h-5 w-5 min-w-5 p-0"
            onPointerDown={(event) => event.stopPropagation()}
            onPress={onMoveLeft}
          >
            <ChevronLeft className="size-3.5 stroke-[1.25]" />
          </Button>
        </Tooltip>
      ) : (
        <span className="h-5 w-5" />
      )}

      {canMoveRight ? (
        <Tooltip delay={300}>
          <Button
            isIconOnly
            size="sm"
            variant="ghost"
            aria-label="Переместить доску вправо"
            className="pointer-events-auto text-muted/50 hover:text-muted/80 h-5 w-5 min-w-5 p-0"
            onPointerDown={(event) => event.stopPropagation()}
            onPress={onMoveRight}
          >
            <ChevronRight className="size-3.5 stroke-[1.25]" />
          </Button>
        </Tooltip>
      ) : (
        <span className="h-5 w-5" />
      )}
    </div>
  );
}

