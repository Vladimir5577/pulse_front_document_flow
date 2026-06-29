'use client';

import { Check, Plus } from '@gravity-ui/icons';
import { Avatar, Popover, SearchField } from '@heroui/react';
import { useMemo, useState } from 'react';
import { ButtonIcon } from '@/components/ButtonIcon';
import { formatProjectMemberName } from '@/features/Projects/ProjectEdit/utils';
import { isActionAllowed } from '@/features/Projects/utils/rightsUtils';
import { UserAssignDialog } from '@/features/Users/modals/UserAssignDialog';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setBoardCardAssignee } from '@/redux/projects/projectsThunkCards';
import type { BoardCard } from '@/types/features/projects';
import type { UserAssignMemberOption } from '../KanbanCard/EditDialog/UserAssign';

const optionButtonClassName =
  'hover:bg-default flex w-full min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50';

function getAssignTriggerElement(taskId: number): Element | null {
  return (
    document.getElementById(`kanban-card-assignee-trigger-${taskId}`) ??
    document.getElementById(`kanban-card-menu-trigger-${taskId}`)
  );
}

interface KanbanStickerMenuUserAssignProps {
  task: BoardCard | null;
  onOpenChange: (open: boolean) => void;
}

export function KanbanStickerMenuUserAssign({ task, onOpenChange }: KanbanStickerMenuUserAssignProps) {
  const dispatch = useAppDispatch();
  const members = useAppSelector((state) => state.projects.view.data?.members ?? []);
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const boardItems = useAppSelector((state) => state.projects.boardView.data?.items ?? []);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [cardIdForDialog, setCardIdForDialog] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const triggerElement = useMemo(() => {
    if (!task) return null;
    return getAssignTriggerElement(task.id);
  }, [task]);

  const triggerRef = useMemo(
    () => ({ current: triggerElement }) as React.RefObject<Element | null>,
    [triggerElement],
  );

  const resolvedTask = useMemo(() => {
    if (task) {
      return boardItems.find((item) => item.id === task.id) ?? task;
    }
    if (cardIdForDialog != null) {
      return boardItems.find((item) => item.id === cardIdForDialog) ?? null;
    }
    return null;
  }, [boardItems, cardIdForDialog, task]);

  const canEdit = isActionAllowed('card_edit', memberRole);
  const assignee = resolvedTask?.assignees[0] ?? null;
  const assignedUserId = assignee?.id ? String(assignee.id) : null;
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
    if (!query) {
      return memberOptions;
    }
    return memberOptions.filter((option) => option.label.toLowerCase().includes(query));
  }, [memberOptions, searchQuery]);

  const closePopover = () => {
    onOpenChange(false);
    setSearchQuery('');
  };

  const handleAssigneeChange = async (cardId: number, userId: string | null) => {
    if (isSaving) return;

    setIsSaving(true);
    try {
      await dispatch(setBoardCardAssignee(cardId, userId ? Number(userId) : null));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSelectUnassigned = () => {
    const cardId = resolvedTask?.id;
    closePopover();
    if (cardId != null && assignedUserId !== null) {
      void handleAssigneeChange(cardId, null);
    }
  };

  const handleSelectMember = async (optionId: string) => {
    const cardId = resolvedTask?.id;
    closePopover();
    if (cardId != null && optionId !== assignedUserId) {
      await handleAssigneeChange(cardId, optionId);
    }
  };

  const handleOpenDialog = () => {
    if (resolvedTask) {
      setCardIdForDialog(resolvedTask.id);
    }
    closePopover();
    setIsDialogOpen(true);
  };

  const handleDialogOpenChange = (open: boolean) => {
    setIsDialogOpen(open);
    if (!open) {
      setCardIdForDialog(null);
    }
  };

  if (!resolvedTask && !isDialogOpen) {
    return null;
  }

  return (
    <>
      {task && triggerElement ? (
        <Popover isOpen onOpenChange={(open) => !open && closePopover()}>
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
                    label="Выбрать из всех пользователей"
                    isDisabled={isSaving}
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
                  <span className={assignedUserId === null ? 'font-medium' : undefined}>Не назначен</span>
                  {assignedUserId === null ? (
                    <Check className="text-accent ms-auto size-3.5 shrink-0" />
                  ) : null}
                </button>
                {filteredMemberOptions.length === 0 && searchQuery.trim() ? (
                  <p className="text-muted px-2 py-4 text-center text-sm">Ничего не найдено</p>
                ) : null}
                {filteredMemberOptions.map((option) => {
                  const isActive = assignedUserId != null && assignedUserId === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      disabled={isTriggerDisabled}
                      className={optionButtonClassName}
                      onClick={() => void handleSelectMember(option.id)}
                    >
                      <Avatar className="size-5 shrink-0" size="sm">
                        {option.avatarUrl ? <Avatar.Image alt={option.label} src={option.avatarUrl} /> : null}
                        <Avatar.Fallback>{option.label[0] ?? '?'}</Avatar.Fallback>
                      </Avatar>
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
          description="Пользователь будет добавлен в проект (если ещё не участник) и назначен исполнителем."
          isOpen={isDialogOpen}
          title="Назначить исполнителя"
          onAssign={async (user) => {
            const cardId = cardIdForDialog ?? resolvedTask?.id;
            if (cardId == null) return;
            await handleAssigneeChange(cardId, user.id.toString());
          }}
          onOpenChange={handleDialogOpenChange}
        />
      ) : null}
    </>
  );
}
