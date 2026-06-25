'use client';

import { Modal, Spinner } from '@heroui/react';
import { useCallback, useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import Users from '@/features/Users';
import { useAppDispatch } from '@/redux/hooks';
import { addProjectMember } from '@/redux/projects/projectsThunkMembers';
import type { UserListItem } from '@/types/features/users';

interface DialogAddUserProps {
  projectId: number;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DialogAddUser({ projectId, isOpen, onOpenChange }: DialogAddUserProps) {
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
        await dispatch(addProjectMember(projectId, user.id));
        toast.success('Участник добавлен');
        onOpenChange(false);
      } catch (e: unknown) {
        if (e instanceof Error && e.message.includes('Request failed')) {
          return;
        }
        toast.info((e as Error)?.message || 'Не удалось добавить участника');
      } finally {
        setIsAdding(false);
      }
    },
    [dispatch, isAdding, onOpenChange, projectId],
  );

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container>
        <Modal.Dialog className="min-w-[1200px]">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Добавление участника проекта</Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            <div className="relative min-h-[200px]">
              {isOpen ? (
                <Users
                  isReset
                  onUserClick={handleUserClick}
                  excludeColumns={['patronymic', 'createdAt', 'lastSeenAt']}
                />
              ) : null}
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
