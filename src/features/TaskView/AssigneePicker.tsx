'use client';

import { Check, Plus } from '@gravity-ui/icons';
import { Popover, SearchField } from '@heroui/react';
import { type ReactNode, useState } from 'react';
import { AvatarWithNameLetters } from '@/components/AvatarWithNameLetters';
import { ButtonIcon } from '@/components/ButtonIcon';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { UserAssignDialog } from '@/features/Users/modals/UserAssignDialog';
import { useAppSelector } from '@/redux/hooks';
import { useProjectMemberOptions } from './Subtasks/useProjectMemberOptions';

const optionButtonClassName =
  'hover:bg-default flex w-full min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50';

export function AssigneePicker({
  selectedUserId,
  onAssign,
  isSubtask = false,
  className,
  children,
}: {
  selectedUserId: string | null;
  onAssign: (userId: string | null) => Promise<void>;
  isSubtask?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const memberRole = useAppSelector(
    (state) => state.taskView.context.memberRole ?? state.projects.view.data?.memberRole,
  );
  const memberOptions = useProjectMemberOptions();
  const [isOpen, setIsOpen] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const canEdit = isActionAllowed('card_edit', memberRole);
  // «Выбрать из всех пользователей» добавляет человека в проект, а это право
  // администратора проекта (ProjectMemberService на бэкенде): у редактора
  // кнопка обещала назначение и всегда падала с 403 (FE-22).
  const canAddMember = isActionAllowed('member_add', memberRole);
  const query = searchQuery.trim().toLowerCase();
  const filtered = query
    ? memberOptions.filter((option) => option.label.toLowerCase().includes(query))
    : memberOptions;

  const handleOpenChange = (open: boolean) => {
    if (open && !canEdit) {
      showRightsDeniedModal(true);
      return;
    }
    if (!open) setSearchQuery('');
    setIsOpen(open);
  };

  const runAssign = async (userId: string | null) => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await onAssign(userId);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSelect = async (userId: string | null) => {
    setIsOpen(false);
    setSearchQuery('');
    if (userId !== selectedUserId) {
      await runAssign(userId);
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
              {canAddMember ? (
                <ButtonIcon
                  label="Выбрать из всех пользователей"
                  isDisabled={isSaving}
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
                onClick={() => void handleSelect(null)}
              >
                <span className={selectedUserId === null ? 'font-medium' : undefined}>Не назначен</span>
                {selectedUserId === null ? (
                  <Check className="text-accent ms-auto size-3.5 shrink-0" />
                ) : null}
              </button>
              {filtered.length === 0 && query ? (
                <p className="text-muted px-2 py-4 text-center text-sm">Никого не найдено</p>
              ) : null}
              {filtered.map((option) => {
                const isActive = selectedUserId === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    disabled={isSaving}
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

      {canAddMember ? (
        <UserAssignDialog
          isOpen={isDialogOpen}
          title={isSubtask ? 'Исполнитель подзадачи' : 'Назначить исполнителя'}
          description={
            isSubtask
              ? 'Пользователь будет добавлен в проект (если ещё не участник) и назначен исполнителем подзадачи.'
              : 'Пользователь будет добавлен в проект (если ещё не участник) и назначен исполнителем.'
          }
          onAssign={async (user) => {
            await runAssign(user.id.toString());
          }}
          onOpenChange={setIsDialogOpen}
        />
      ) : null}
    </>
  );
}
