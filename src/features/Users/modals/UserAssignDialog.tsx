'use client';

import { Modal, Spinner } from '@heroui/react';
import { useCallback, useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import Users from '@/features/Users';
import type { UserListItem } from '@/types/features/users';

interface UserAssignDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  onAssign: (user: UserListItem) => Promise<void>;
  errorMessage?: string;
}

export function UserAssignDialog({
  isOpen,
  onOpenChange,
  title,
  description,
  onAssign,
  errorMessage = 'Не удалось назначить исполнителя',
}: UserAssignDialogProps) {
  const [isAssigning, setIsAssigning] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setIsAssigning(false);
    }
  }, [isOpen]);

  const handleUserClick = useCallback(
    async (user: UserListItem) => {
      if (isAssigning) {
        return;
      }

      setIsAssigning(true);

      try {
        await onAssign(user);
        onOpenChange(false);
      } catch (e: unknown) {
        toast.info((e as Error)?.message || errorMessage);
      } finally {
        setIsAssigning(false);
      }
    },
    [errorMessage, isAssigning, onAssign, onOpenChange],
  );

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container>
        <Modal.Dialog className="sm:min-w-[700px] xl:min-w-[1200px]">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>{title}</Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            {description ? <p className="text-muted mb-3 text-sm">{description}</p> : null}
            <div className="relative min-h-[200px]">
              {isOpen ? (
                <Users
                  isReset
                  className="p-0"
                  onUserClick={handleUserClick}
                  excludeColumns={['patronymic', 'createdAt', 'lastSeenAt']}
                />
              ) : null}
              {isAssigning ? (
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
