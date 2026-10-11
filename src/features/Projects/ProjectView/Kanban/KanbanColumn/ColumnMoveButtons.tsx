'use client';

import { ChevronLeft, ChevronRight } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { useAppSelector } from '@/redux/hooks';

export function ColumnMoveButtons({
  canMoveLeft,
  canMoveRight,
  onMoveLeft,
  onMoveRight,
  handleRef,
  canDrag,
}: {
  canMoveLeft: boolean;
  canMoveRight: boolean;
  onMoveLeft: () => void;
  onMoveRight: () => void;
  handleRef?: (element: Element | null) => void;
  canDrag?: boolean;
}) {
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const canEditColumn = isActionAllowed('column_edit', memberRole);

  const handleMoveLeft = () => {
    if (!canEditColumn) {
      showRightsDeniedModal(true);
      return;
    }
    onMoveLeft();
  };

  const handleMoveRight = () => {
    if (!canEditColumn) {
      showRightsDeniedModal(true);
      return;
    }
    onMoveRight();
  };

  if (!canMoveLeft && !canMoveRight) {
    return null;
  }

  return (
    <div
      className="pointer-events-auto absolute inset-x-0 top-0.5 z-10 flex h-5 items-center justify-between opacity-100 transition-opacity duration-150 md:pointer-events-none md:opacity-0 md:group-hover:pointer-events-auto md:group-hover:opacity-100 md:group-focus-within:pointer-events-auto md:group-focus-within:opacity-100"
      aria-hidden={!canMoveLeft && !canMoveRight}
    >
      {canMoveLeft ? (
        <Button
          isIconOnly
          aria-label="Переместить колонку влево"
          size="sm"
          variant="ghost"
          className="text-background/50 hover:text-muted/80 h-5 w-5 min-w-5 shrink-0 p-0 after:absolute after:content-[''] after:inset-[min(0px,calc((100%_-_44px)/2))]"
          onPress={handleMoveLeft}
        >
          <ChevronLeft className="size-2.5 stroke-[1.25]" />
        </Button>
      ) : null}
      {canDrag ? (
        <div
          ref={handleRef}
          data-kanban-column-drag-handle=""
          aria-label="Переместить колонку"
          className="h-5 min-w-0 flex-1 touch-none cursor-grab active:cursor-grabbing"
        />
      ) : (
        <span className="h-5 min-w-0 flex-1" aria-hidden />
      )}
      {canMoveRight ? (
        <Button
          isIconOnly
          aria-label="Переместить колонку вправо"
          size="sm"
          variant="ghost"
          className="text-background/50 hover:text-muted/80 h-5 w-5 min-w-5 shrink-0 p-0 after:absolute after:content-[''] after:inset-[min(0px,calc((100%_-_44px)/2))]"
          onPress={handleMoveRight}
        >
          <ChevronRight className="size-2.5 stroke-[1.25]" />
        </Button>
      ) : null}
    </div>
  );
}
