'use client';

import { ChevronLeft, ChevronRight } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { cn } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';

const moveButtonBaseClassName =
  'board-move-buttons__btn size-5 min-w-5 p-0 text-muted data-[hovered=true]:text-foreground data-[hovered=true]:ring-1 data-[hovered=true]:ring-inset data-[hovered=true]:ring-border/35 after:absolute after:content-[''] after:inset-[min(0px,calc((100%_-_44px)/2))]';

interface Props {
  canMoveLeft: boolean;
  canMoveRight: boolean;
  onMoveLeft: () => void;
  onMoveRight: () => void;
  isActiveBoard: boolean;
}

export function BoardMoveButtons({
  canMoveLeft,
  canMoveRight,
  onMoveLeft,
  onMoveRight,
  isActiveBoard
}: Props) {
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const canEditBoard = isActionAllowed('board_edit', memberRole);

  const handleMoveLeft = () => {
    if (!canEditBoard) {
      showRightsDeniedModal(true);
      return;
    }
    onMoveLeft();
  };

  const handleMoveRight = () => {
    if (!canEditBoard) {
      showRightsDeniedModal(true);
      return;
    }
    onMoveRight();
  };

  if (!canMoveLeft && !canMoveRight) {
    return null;
  }

  const moveButtonClassName = cn(
    moveButtonBaseClassName,
    isActiveBoard
      ? 'pointer-events-auto'
      : 'pointer-events-none group-hover:pointer-events-auto group-focus-within:pointer-events-auto',
  );

  return (
    <div
      className={cn(
        'pointer-events-none absolute inset-y-0 -inset-x-5 z-10 flex items-center justify-between transition-opacity duration-150',
        isActiveBoard
          ? 'opacity-100'
          : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100',
      )}
    >
      {canMoveLeft ? (
        <Button
          isIconOnly
          aria-label="Переместить доску влево"
          size="sm"
          variant="ghost"
          className={moveButtonClassName}
          onPointerDown={(event) => event.stopPropagation()}
          onPress={handleMoveLeft}
        >
          <ChevronLeft className="size-3.5 stroke-[1.25]" />
        </Button>
      ) : (
        <span className="h-5 w-5" />
      )}

      {canMoveRight ? (
        <Button
          isIconOnly
          aria-label="Переместить доску вправо"
          size="sm"
          variant="ghost"
          className={moveButtonClassName}
          onPointerDown={(event) => event.stopPropagation()}
          onPress={handleMoveRight}
        >
          <ChevronRight className="size-3.5 stroke-[1.25]" />
        </Button>
      ) : (
        <span className="h-5 w-5" />
      )}
    </div>
  );
}
