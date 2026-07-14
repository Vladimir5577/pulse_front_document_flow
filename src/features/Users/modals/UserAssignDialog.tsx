'use client';

import { Xmark } from '@gravity-ui/icons';
import { Button, Chip, Modal, Spinner } from '@heroui/react';
import { useCallback, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { toast } from '@/components/Toast';
import Users from '@/features/Users';
import type { UserListItem } from '@/types/features/users';

interface UserAssignDialogBaseProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  errorMessage?: string;
}

interface UserAssignDialogSingleProps extends UserAssignDialogBaseProps {
  mode?: 'single';
  onAssign: (user: UserListItem) => Promise<void>;
  initialSelectedUsers?: never;
  onAssignMany?: never;
}

interface UserAssignDialogMultipleProps extends UserAssignDialogBaseProps {
  mode: 'multiple';
  /** Ранее выбранные участники — используются как начальный набор чипов. */
  initialSelectedUsers?: UserListItem[];
  onAssignMany: (users: UserListItem[]) => Promise<void>;
  onAssign?: never;
}

type UserAssignDialogProps = UserAssignDialogSingleProps | UserAssignDialogMultipleProps;

function getUserDisplayName(user: UserListItem): string {
  const parts = [user.lastname, user.firstname].map((part) => part?.trim()).filter(Boolean);
  if (parts.length > 0) {
    return parts.join(' ');
  }

  const fallback = user.login?.trim();
  return fallback ? fallback : `#${user.id}`;
}

export function UserAssignDialog(props: UserAssignDialogProps) {
  const {
    isOpen,
    onOpenChange,
    title,
    description,
    errorMessage = 'Не удалось назначить исполнителя',
  } = props;
  const isMultiple = props.mode === 'multiple';

  const [isAssigning, setIsAssigning] = useState(false);
  const [selectedMap, setSelectedMap] = useState<Map<number, UserListItem>>(new Map());
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);

  const initialSelectedUsers = isMultiple ? props.initialSelectedUsers : undefined;

  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);

    if (!isOpen) {
      setIsAssigning(false);
    } else if (isMultiple) {
      const initial = new Map<number, UserListItem>();
      for (const user of initialSelectedUsers ?? []) {
        initial.set(user.id, user);
      }
      setSelectedMap(initial);
    } else {
      setSelectedMap(new Map());
    }
  }

  const selectedUserIds = useMemo(() => new Set(selectedMap.keys()), [selectedMap]);
  const selectedUsersList = useMemo(() => Array.from(selectedMap.values()), [selectedMap]);

  const handleSingleUserClick = useCallback(
    async (user: UserListItem) => {
      if (isAssigning || isMultiple) {
        return;
      }

      const onAssign = (props as UserAssignDialogSingleProps).onAssign;
      if (!onAssign) {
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
    [errorMessage, isAssigning, isMultiple, onOpenChange, props],
  );

  const handleToggleUser = useCallback((user: UserListItem, isSelected: boolean) => {
    setSelectedMap((prev) => {
      const next = new Map(prev);
      if (isSelected) {
        next.set(user.id, user);
      } else {
        next.delete(user.id);
      }
      return next;
    });
  }, []);

  const handleRemoveSelected = useCallback((userId: number) => {
    setSelectedMap((prev) => {
      if (!prev.has(userId)) {
        return prev;
      }
      const next = new Map(prev);
      next.delete(userId);
      return next;
    });
  }, []);

  const handleCancel = useCallback(() => {
    onOpenChange(false);
  }, [onOpenChange]);

  const handleSave = useCallback(async () => {
    if (!isMultiple || isAssigning) {
      return;
    }

    const onAssignMany = (props as UserAssignDialogMultipleProps).onAssignMany;

    setIsAssigning(true);

    try {
      await onAssignMany(selectedUsersList);
      onOpenChange(false);
    } catch (e: unknown) {
      toast.info((e as Error)?.message || errorMessage);
    } finally {
      setIsAssigning(false);
    }
  }, [errorMessage, isAssigning, isMultiple, onOpenChange, props, selectedUsersList]);

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="top" className="max-sm:items-stretch max-sm:p-0">
        <Modal.Dialog className="max-sm:h-dvh max-sm:min-h-dvh max-sm:rounded-none max-sm:shadow-none sm:h-[85vh] sm:min-w-[700px] sm:max-h-[900px] xl:min-w-[1200px]">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>{title}</Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex min-h-0 flex-col">
            {description ? <p className="text-muted mb-3 shrink-0 text-sm">{description}</p> : null}

            {isMultiple ? (
              <div className="border-border mb-4 flex max-h-[120px] shrink-0 flex-wrap items-center gap-2 overflow-y-auto rounded-xl">
                {selectedUsersList.length === 0 ? (
                  <p className="text-muted text-sm">Никого не выбрано</p>
                ) : (
                  selectedUsersList.map((user) => {
                    const displayName = getUserDisplayName(user);

                    return (
                      <Chip
                        key={user.id}
                        color="accent"
                        variant="soft"
                        className="max-w-full pe-1"
                      >
                        <Chip.Label className="truncate">{displayName}</Chip.Label>
                        <ButtonIcon
                          label={`Исключить ${displayName}`}
                          className="text-inherit min-h-4 min-w-4 max-h-4 max-w-4 shrink-0 hover:bg-transparent"
                          isDisabled={isAssigning}
                          size="sm"
                          variant="ghost"
                          onPress={() => handleRemoveSelected(user.id)}
                        >
                          <Xmark className="size-3" />
                        </ButtonIcon>
                      </Chip>
                    );
                  })
                )}
              </div>
            ) : null}

            <div className="relative min-h-[200px] flex-1 overflow-y-auto">
              {isOpen ? (
                <Users
                  isReset
                  className="p-0!"
                  excludeColumns={['patronymic', 'createdAt', 'lastSeenAt', 'status', 'id']}
                  {...(isMultiple
                    ? {
                      selectionMode: 'multiple' as const,
                      selectedUserIds,
                      onToggleUser: handleToggleUser,
                    }
                    : {
                      onUserClick: handleSingleUserClick,
                    })}
                />
              ) : null}
              {isAssigning ? (
                <div className="bg-background/60 absolute inset-0 z-10 flex items-center justify-center">
                  <Spinner size="lg" color="accent" />
                </div>
              ) : null}
            </div>
          </Modal.Body>
          {isMultiple ? (
            <Modal.Footer>
              <Button variant="secondary" isDisabled={isAssigning} onPress={handleCancel}>
                Отмена
              </Button>
              <Button variant="primary" isDisabled={isAssigning} onPress={() => void handleSave()}>
                Сохранить
              </Button>
            </Modal.Footer>
          ) : null}
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
