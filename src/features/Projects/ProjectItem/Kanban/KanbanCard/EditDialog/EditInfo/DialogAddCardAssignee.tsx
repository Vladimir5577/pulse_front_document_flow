'use client';

import { Modal, Spinner } from '@heroui/react';
import { useCallback, useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import Users from '@/features/Users';
import { useAppDispatch } from '@/redux/hooks';
import { setBoardCardAssignee } from '@/redux/projects/projectsThunkCards';
import type { UserListItem } from '@/types/features/users';

interface DialogAddCardAssigneeProps {
  cardId: number;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DialogAddCardAssignee({ cardId, isOpen, onOpenChange }: DialogAddCardAssigneeProps) {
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
        await dispatch(setBoardCardAssignee(cardId, user.id));
        toast.success('Исполнитель назначен');
        onOpenChange(false);
      } catch (e: unknown) {
        if (e instanceof Error && e.message.includes('Request failed')) {
          return;
        }
        toast.info((e as Error)?.message || 'Не удалось назначить исполнителя');
      } finally {
        setIsAdding(false);
      }
    },
    [cardId, dispatch, isAdding, onOpenChange],
  );

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container>
        <Modal.Dialog className="min-w-[1200px]">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Добавление исполнителя</Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            <p className="text-muted mb-3 text-sm">
              Пользователь будет добавлен в проект (если ещё не участник) и назначен исполнителем
              задачи.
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
