'use client';

import { ChevronLeft, ChevronRight } from '@gravity-ui/icons';
import { ButtonIcon } from '@/components/ButtonIcon';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { useAppSelector } from '@/redux/hooks';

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
      className="board-move-buttons pointer-events-none absolute inset-y-0 -left-5 -right-5 z-10 flex items-center justify-between"
      data-active={isActiveBoard || undefined}
    >
      {canMoveLeft ? (
        <ButtonIcon
          label="Переместить доску влево"
          size="sm"
          variant="ghost"
          className="board-move-buttons__btn pointer-events-auto h-5 w-5 min-w-5 p-0"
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
          className="board-move-buttons__btn pointer-events-auto h-5 w-5 min-w-5 p-0"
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
