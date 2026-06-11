'use client';

import { Modal, Spinner } from '@heroui/react';
import { useCallback, useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import Users from '@/features/Users';
import { useAppDispatch } from '@/redux/hooks';
import { updateBoardCardSubtask } from '@/redux/projects/projectsThunkSubtasks';
import type { UserListItem } from '@/types/features/users';

interface DialogAddSubtaskAssigneeProps {
  cardId: number;
  subtaskId: number;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DialogAddSubtaskAssignee({
  cardId,
  subtaskId,
  isOpen,
  onOpenChange,
}: DialogAddSubtaskAssigneeProps) {
  const dispatch = useAppDispatch();
  const [isAdding, setIsAdding] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setIsAdding(false);
    }
  }, [isOpen]);

  const handleUserClick = useCallback(
    async (user: UserListItem) => {
      if (isAdding) {
        return;
      }

      setIsAdding(true);

      try {
        await dispatch(updateBoardCardSubtask(cardId, subtaskId, { userId: user.id }));
        onOpenChange(false);
      } catch (e: unknown) {
        toast.info((e as Error)?.message || 'Не удалось назначить исполнителя');
      } finally {
        setIsAdding(false);
      }
    },
    [cardId, subtaskId, dispatch, isAdding, onOpenChange],
  );

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container>
        <Modal.Dialog className="min-w-[1200px]">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Исполнитель подзадачи</Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            <p className="text-muted mb-3 text-sm">
              Пользователь будет добавлен в проект (если ещё не участник) и назначен исполнителем
              подзадачи.
            </p>
            <div className="relative min-h-[200px]">
              {isOpen ? <Users isReset onUserClick={handleUserClick} /> : null}
              {isAdding ? (
                <div className="bg-background/60 absolute inset-0 z-10 flex items-center justify-center">
                  <Spinner size="lg" color="accent" />
                </div>
              ) : null}
            </div>
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
