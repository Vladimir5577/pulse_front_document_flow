'use client';

import { Check, Plus } from '@gravity-ui/icons';
import { Popover, SearchField } from '@heroui/react';
import { type ReactNode, useState } from 'react';
import { AvatarWithNameLetters } from '@/components/AvatarWithNameLetters';
import { ButtonIcon } from '@/components/ButtonIcon';
import { MAX_CARD_ASSIGNEES, overAssigneeLimit } from '@/features/Projects/utils/assigneeLimit';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { UserAssignDialog } from '@/features/Users/modals/UserAssignDialog';
import { useAppSelector } from '@/redux/hooks';
import { useProjectMemberOptions } from './Subtasks/useProjectMemberOptions';

const optionButtonClassName =
  'hover:bg-default flex w-full min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50';

export function AssigneePicker({
  selectedUserIds,
  onAssign,
  multiple = false,
  isSubtask = false,
  isDisabled = false,
  className,
  children,
}: {
  selectedUserIds: string[];
  onAssign: (userIds: string[]) => Promise<void>;
  multiple?: boolean;
  isSubtask?: boolean;
  isDisabled?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const memberRole = useAppSelector(
    (state) => state.taskView.context.memberRole ?? state.projects.view.data?.memberRole,
  );
  const memberOptions = useProjectMemberOptions();
  const currentUserId = useAppSelector((state) =>
    state.auth.user?.id != null ? String(state.auth.user.id) : null,
  );
  const [isOpen, setIsOpen] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const canEdit = isActionAllowed('card_edit', memberRole);
  const query = searchQuery.trim().toLowerCase();
  const matched = query
    ? memberOptions.filter((option) => option.label.toLowerCase().includes(query))
    : memberOptions;
  const selfIndex = currentUserId == null ? -1 : matched.findIndex((option) => option.id === currentUserId);
  const filtered =
    selfIndex <= 0 ? matched : [matched[selfIndex], ...matched.slice(0, selfIndex), ...matched.slice(selfIndex + 1)];

  const handleOpenChange = (open: boolean) => {
    if (open && isDisabled) return;
    if (open && !canEdit) {
      showRightsDeniedModal(true);
      return;
    }
    if (!open) setSearchQuery('');
    setIsOpen(open);
  };

  const runAssign = async (userIds: string[]) => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await onAssign(userIds);
    } finally {
      setIsSaving(false);
    }
  };

  const closeList = () => {
    setIsOpen(false);
    setSearchQuery('');
  };

  const handleClear = async () => {
    if (!multiple) closeList();
    if (selectedUserIds.length > 0) {
      await runAssign([]);
    }
  };

  const atAssigneeLimit = multiple && selectedUserIds.length >= MAX_CARD_ASSIGNEES;

  const handleSelect = async (userId: string) => {
    if (multiple) {
      if (selectedUserIds.includes(userId)) {
        await runAssign(selectedUserIds.filter((id) => id !== userId));
        return;
      }
      if (overAssigneeLimit(selectedUserIds.length + 1)) return;
      await runAssign([...selectedUserIds, userId]);
      return;
    }
    closeList();
    if (selectedUserIds[0] !== userId) {
      await runAssign([userId]);
    }
  };

  return (
    <>
      <Popover isOpen={isOpen} onOpenChange={handleOpenChange}>
        <Popover.Trigger
          className={className}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          {children}
        </Popover.Trigger>
        <Popover.Content
          className="min-w-70 w-[var(--trigger-width)] max-w-full rounded-xl p-1"
          placement="bottom start"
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
              {canEdit && !isDisabled ? (
                <ButtonIcon
                  label={atAssigneeLimit ? 'Не больше 8 исполнителей' : 'Выбрать из всех пользователей'}
                  isDisabled={isSaving || atAssigneeLimit}
                  size="sm"
                  variant="ghost"
                  onPress={() => {
                    setIsDialogOpen(true);
                    setIsOpen(false);
                    setSearchQuery('');
                  }}
                >
                  <Plus className="size-4" />
                </ButtonIcon>
              ) : null}
            </div>
            <div className="max-h-[200px] overflow-y-auto sm:max-h-[300px]">
              <button
                type="button"
                disabled={isSaving}
                className={optionButtonClassName}
                onClick={() => void handleClear()}
              >
                <span className={selectedUserIds.length === 0 ? 'font-medium' : undefined}>
                  {multiple && selectedUserIds.length > 0 ? 'Снять всех' : 'Не назначен'}
                </span>
                {selectedUserIds.length === 0 ? (
                  <Check className="text-accent ms-auto size-3.5 shrink-0" />
                ) : null}
              </button>
              {filtered.length === 0 && query ? (
                <p className="text-muted px-2 py-4 text-center text-sm">Никого не найдено</p>
              ) : null}
              {filtered.map((option) => {
                const isActive = selectedUserIds.includes(option.id);
                return (
                  <button
                    key={option.id}
                    type="button"
                    disabled={isSaving || (atAssigneeLimit && !isActive)}
                    title={atAssigneeLimit && !isActive ? 'Не больше 8 исполнителей' : undefined}
                    className={optionButtonClassName}
                    onClick={() => void handleSelect(option.id)}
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

      {canEdit && !isDisabled ? (
        <UserAssignDialog
          isOpen={isDialogOpen}
          title={isSubtask ? 'Исполнитель подзадачи' : multiple ? 'Назначить исполнителей' : 'Назначить исполнителя'}
          description={
            isSubtask
              ? 'Пользователь будет добавлен в проект (если ещё не участник) и назначен исполнителем подзадачи.'
              : 'Пользователь будет добавлен в проект (если ещё не участник) и назначен исполнителем.'
          }
          onAssign={async (user) => {
            const id = user.id.toString();
            if (multiple) {
              if (selectedUserIds.includes(id) || overAssigneeLimit(selectedUserIds.length + 1)) return;
              await runAssign([...selectedUserIds, id]);
              return;
            }
            if (selectedUserIds[0] !== id) await runAssign([id]);
          }}
          onOpenChange={setIsDialogOpen}
        />
      ) : null}
    </>
  );
}
