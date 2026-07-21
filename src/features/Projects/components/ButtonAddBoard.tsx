'use client';

import { Plus } from '@gravity-ui/icons';

import { ButtonIcon } from '@/components/ButtonIcon';
import { cn } from '@/lib/utils';

interface ButtonAddBoardProps {
  onPress: () => void;
  className?: string;
}

export function ButtonAddBoard({ onPress, className }: ButtonAddBoardProps) {
  return (
    <ButtonIcon
      id="tour-kanban-add-board"
      label="Добавить доску"
      size="sm"
      className={cn('size-[24px] min-h-[24px] min-w-[24px] p-0', className)}
      variant="primary"
      onPointerDown={(event) => event.stopPropagation()}
      onPress={onPress}
    >
      <Plus className="size-3" />
    </ButtonIcon>
  );
}
