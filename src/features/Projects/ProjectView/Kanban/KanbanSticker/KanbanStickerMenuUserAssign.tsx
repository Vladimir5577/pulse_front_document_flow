'use client';

import { Check, Plus } from '@gravity-ui/icons';
import { Popover, SearchField } from '@heroui/react';
import { AvatarWithNameLetters } from '@/components/AvatarWithNameLetters';
import { useMemo, useRef, useState } from 'react';
import { ButtonIcon } from '@/components/ButtonIcon';
import { formatProjectMemberName } from '@/features/Projects/ProjectEdit/utils';
import { MAX_CARD_ASSIGNEES, overAssigneeLimit } from '@/features/Projects/utils/assigneeLimit';
import { isActionAllowed } from '@/features/Projects/utils/rightsUtils';
import { UserAssignDialog } from '@/features/Users/modals/UserAssignDialog';
import { useAppSelector } from '@/redux/hooks';

const optionButtonClassName =
  'hover:bg-default flex w-full min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50';

export interface UserAssignMemberOption {
  id: string;
  label: string;
  avatarUrl: string | null;
}

export interface KanbanStickerUserAssignTask {
  id: number;
  subtaskId?: number;
  selectedUserIds: string[];
}

export type OpenStickerUserAssignee = (task: KanbanStickerUserAssignTask, triggerElement: Element) => void;

interface KanbanStickerMenuUserAssignProps {
  task: KanbanStickerUserAssignTask | null;
  triggerElement: Element | null;
  selectedUserIds: string[];
  onAssigneeChange: (userIds: string[]) => Promise<void>;
  onOpenChange: (open: boolean) => void;
  onSessionEnd: () => void;
}

export function KanbanStickerMenuUserAssign({
  task,
  triggerElement,
  selectedUserIds,
  onAssigneeChange,
  onOpenChange,
  onSessionEnd,
}: KanbanStickerMenuUserAssignProps) {
  const members = useAppSelector((state) => state.projects.view.data?.members ?? []);
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const currentUserId = useAppSelector((state) =>
    state.auth.user?.id != null ? String(state.auth.user.id) : null,
  );
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const isOpeningDialogRef = useRef(false);

  const triggerRef = useMemo(
    () => ({ current: triggerElement }) as React.RefObject<Element | null>,
    [triggerElement],
  );

  const isSubtaskMode = task?.subtaskId != null;

  const canEdit = isActionAllowed('card_edit', memberRole);
  const isTriggerDisabled = !canEdit || isSaving;

  const memberOptions = useMemo(
    () =>
      members
        .map((member) => {
          if (member.userId == null) return null;
          return {
            id: String(member.userId),
            label: formatProjectMemberName(member),
            avatarUrl: member.avatarUrl,
          };
        })
        .filter((option): option is UserAssignMemberOption => option != null),
    [members],
  );

  const filteredMemberOptions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const matched = query
      ? memberOptions.filter((option) => option.label.toLowerCase().includes(query))
      : memberOptions;
    const index = currentUserId == null ? -1 : matched.findIndex((option) => option.id === currentUserId);
    if (index <= 0) return matched;
    return [matched[index], ...matched.slice(0, index), ...matched.slice(index + 1)];
  }, [currentUserId, memberOptions, searchQuery]);

  const multiple = !isSubtaskMode;
  const dialogTitle = isSubtaskMode ? 'Исполнитель подзадачи' : 'Назначить исполнителей';
  const dialogDescription = isSubtaskMode
    ? 'Пользователь будет добавлен в проект (если ещё не участник) и назначен исполнителем подзадачи.'
    : 'Пользователь будет добавлен в проект (если ещё не участник) и назначен исполнителем.';

  const closePopover = () => {
    onOpenChange(false);
    setSearchQuery('');
  };

  const handlePopoverOpenChange = (open: boolean) => {
    if (!open) {
      closePopover();
      if (!isOpeningDialogRef.current) {
        onSessionEnd();
      }
    }
  };

  const handleAssigneeChange = async (userIds: string[]) => {
    if (isSaving) return;

    setIsSaving(true);
    try {
      await onAssigneeChange(userIds);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSelectUnassigned = () => {
    if (!multiple) closePopover();
    if (selectedUserIds.length > 0) {
      const done = handleAssigneeChange([]);
      if (!multiple) void done.finally(onSessionEnd);
      return;
    }
    if (!multiple) onSessionEnd();
  };

  const atAssigneeLimit = multiple && selectedUserIds.length >= MAX_CARD_ASSIGNEES;

  const handleSelectMember = async (optionId: string) => {
    if (multiple) {
      if (selectedUserIds.includes(optionId)) {
        await handleAssigneeChange(selectedUserIds.filter((id) => id !== optionId));
        return;
      }
      if (overAssigneeLimit(selectedUserIds.length + 1)) return;
      await handleAssigneeChange([...selectedUserIds, optionId]);
      return;
    }
    closePopover();
    try {
      if (selectedUserIds[0] !== optionId) {
        await handleAssigneeChange([optionId]);
      }
    } finally {
      onSessionEnd();
    }
  };

  const handleOpenDialog = () => {
    isOpeningDialogRef.current = true;
    setIsDialogOpen(true);
    closePopover();
    queueMicrotask(() => {
      isOpeningDialogRef.current = false;
    });
  };

  const handleDialogOpenChange = (open: boolean) => {
    setIsDialogOpen(open);
    if (!open) {
      onSessionEnd();
    }
  };

  if (!task && !isDialogOpen) {
    return null;
  }

  return (
    <>
      {task && triggerElement ? (
        <Popover isOpen onOpenChange={handlePopoverOpenChange}>
          <Popover.Trigger aria-hidden className="pointer-events-none sr-only" tabIndex={-1}>
            <span />
          </Popover.Trigger>
          <Popover.Content
            triggerRef={triggerRef}
            className="min-w-70 w-[var(--trigger-width)] max-w-full rounded-xl p-1"
            placement="bottom start"
            data-kanban-card-sticker-popover=""
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            <Popover.Dialog className="p-0">
              <div className="flex items-center gap-0.5 p-0.5">
                <SearchField
                  aria-label="Поиск пользователя"
                  className="mb-2 min-w-0 flex-1"
                  value={searchQuery}
                  onChange={setSearchQuery}
                >
                  <SearchField.Group className="w-full">
                    <SearchField.SearchIcon />
                    <SearchField.Input className="w-full" placeholder="Поиск…" />
                    <SearchField.ClearButton />
                  </SearchField.Group>
                </SearchField>
                {canEdit ? (
                  <ButtonIcon
                    label={atAssigneeLimit ? 'Не больше 8 исполнителей' : 'Выбрать из всех пользователей'}
                    isDisabled={isSaving || atAssigneeLimit}
                    size="sm"
                    variant="ghost"
                    onPress={handleOpenDialog}
                  >
                    <Plus className="size-4" />
                  </ButtonIcon>
                ) : null}
              </div>
              <div className="max-h-[200px] overflow-y-auto sm:max-h-[300px]">
                <button
                  type="button"
                  disabled={isTriggerDisabled}
                  className={optionButtonClassName}
                  onClick={handleSelectUnassigned}
                >
                  <span className={selectedUserIds.length === 0 ? 'font-medium' : undefined}>
                    {multiple && selectedUserIds.length > 0 ? 'Снять всех' : 'Не назначен'}
                  </span>
                  {selectedUserIds.length === 0 ? (
                    <Check className="text-accent ms-auto size-3.5 shrink-0" />
                  ) : null}
                </button>
                {filteredMemberOptions.length === 0 && searchQuery.trim() ? (
                  <p className="text-muted px-2 py-4 text-center text-sm">Никого не найдено</p>
                ) : null}
                {filteredMemberOptions.map((option) => {
                  const isActive = selectedUserIds.includes(option.id);
                  return (
                    <button
                      key={option.id}
                      type="button"
                      disabled={isTriggerDisabled || (atAssigneeLimit && !isActive)}
                      title={atAssigneeLimit && !isActive ? 'Не больше 8 исполнителей' : undefined}
                      className={optionButtonClassName}
                      onClick={() => void handleSelectMember(option.id)}
                    >
                      <AvatarWithNameLetters
                        name={option.label}
                        avatarUrl={option.avatarUrl}
                        className="shrink-0"
                      />
                      <span className={`truncate ${isActive ? 'font-medium' : undefined}`}>{option.label}</span>
                      {isActive ? <Check className="text-foreground ms-auto size-3.5 shrink-0" /> : null}
                    </button>
                  );
                })}
              </div>
            </Popover.Dialog>
          </Popover.Content>
        </Popover>
      ) : null}

      {canEdit ? (
        <UserAssignDialog
          description={dialogDescription}
          isOpen={isDialogOpen}
          title={dialogTitle}
          onAssign={async (user) => {
            const id = user.id.toString();
            if (multiple) {
              if (selectedUserIds.includes(id) || overAssigneeLimit(selectedUserIds.length + 1)) return;
              await handleAssigneeChange([...selectedUserIds, id]);
              return;
            }
            if (selectedUserIds[0] !== id) await handleAssigneeChange([id]);
          }}
          onOpenChange={handleDialogOpenChange}
        />
      ) : null}
    </>
  );
}
