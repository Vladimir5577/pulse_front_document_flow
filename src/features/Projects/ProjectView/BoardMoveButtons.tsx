'use client';

import { ChevronLeft, ChevronRight } from '@gravity-ui/icons';
import { ButtonIcon } from '@/components/ButtonIcon';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { useAppSelector } from '@/redux/hooks';

const moveButtonClassName =
  'board-move-buttons__btn pointer-events-auto size-5 min-w-5 p-0 text-muted [&:is(:hover,[data-hovered=true])]:text-foreground [&:is(:hover,[data-hovered=true])]:ring-1 [&:is(:hover,[data-hovered=true])]:ring-inset [&:is(:hover,[data-hovered=true])]:ring-border/35';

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

  return (
    <div
      className="pointer-events-none absolute inset-y-0 -inset-x-5 z-10 flex items-center justify-between opacity-58 transition-opacity duration-150 data-active:opacity-78 group-[&:is(:hover,:focus-within)]:opacity-88"
      data-active={isActiveBoard || undefined}
    >
      {canMoveLeft ? (
        <ButtonIcon
          label="Переместить доску влево"
          size="sm"
          variant="ghost"
          className={moveButtonClassName}
          onPointerDown={(event) => event.stopPropagation()}
          onPress={handleMoveLeft}
        >
          <ChevronLeft className="size-3.5 stroke-[1.25]" />
        </ButtonIcon>
      ) : (
        <span className="h-5 w-5" />
      )}

      {canMoveRight ? (
        <ButtonIcon
          label="Переместить доску вправо"
          size="sm"
          variant="ghost"
          className={moveButtonClassName}
          onPointerDown={(event) => event.stopPropagation()}
          onPress={handleMoveRight}
        >
          <ChevronRight className="size-3.5 stroke-[1.25]" />
        </ButtonIcon>
      ) : (
        <span className="h-5 w-5" />
      )}
    </div>
  );
}
