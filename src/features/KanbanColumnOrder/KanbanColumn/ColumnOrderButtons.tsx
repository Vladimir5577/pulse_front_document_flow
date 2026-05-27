'use client';

import { ArrowLeft, ArrowRight } from '@gravity-ui/icons';
import { Button, Tooltip } from '@heroui/react';
import type { ColumnMoveDirection } from '../hooks/useColumnReorderByButtons';

interface ColumnOrderButtonsProps {
  canMoveLeft: boolean;
  canMoveRight: boolean;
  isMoving: boolean;
  onMove: (direction: ColumnMoveDirection) => void;
}

export function ColumnOrderButtons({
  canMoveLeft,
  canMoveRight,
  isMoving,
  onMove,
}: ColumnOrderButtonsProps) {
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      <Tooltip delay={300}>
        <Button
          isIconOnly
          aria-label="Сдвинуть колонку влево"
          size="sm"
          variant="ghost"
          className="h-[25px] w-[25px]"
          isDisabled={!canMoveLeft || isMoving}
          onPress={() => onMove('left')}
        >
          <ArrowLeft className="size-4" />
        </Button>
        <Tooltip.Content>Влево</Tooltip.Content>
      </Tooltip>
      <Tooltip delay={300}>
        <Button
          isIconOnly
          aria-label="Сдвинуть колонку вправо"
          size="sm"
          variant="ghost"
          className="h-[25px] w-[25px]"
          isDisabled={!canMoveRight || isMoving}
          onPress={() => onMove('right')}
        >
          <ArrowRight className="size-4" />
        </Button>
        <Tooltip.Content>Вправо</Tooltip.Content>
      </Tooltip>
    </div>
  );
}
