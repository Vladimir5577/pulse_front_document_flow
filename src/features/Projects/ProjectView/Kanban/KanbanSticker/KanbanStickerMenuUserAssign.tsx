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
import { selectBoardItems } from '@/redux/projects/selectors/projectsSelector';
import { updateBoardCardSubtask } from '@/redux/projects/projectsThunkSubtasks';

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
}

export type OpenStickerUserAssignee = (task: KanbanStickerUserAssignTask, triggerElement: Element) => void;

interface KanbanStickerMenuUserAssignProps {
  task: KanbanStickerUserAssignTask | null;
  triggerElement: Element | null;
  onOpenChange: (open: boolean) => void;
}

export function KanbanStickerMenuUserAssign({
  task,
  triggerElement,
  onOpenChange,
}: KanbanStickerMenuUserAssignProps) {
  const dispatch = useAppDispatch();
  const members = useAppSelector((state) => state.projects.view.data?.members ?? []);
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const boardItems = useAppSelector(selectBoardItems);
  const cardView = useAppSelector((state) => state.projects.cardView.data);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [dialogContext, setDialogContext] = useState<KanbanStickerUserAssignTask | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const triggerRef = useMemo(
    () => ({ current: triggerElement }) as React.RefObject<Element | null>,
    [triggerElement],
  );

  const activeContext = useMemo(() => {
    const cardId = task?.id ?? dialogContext?.id;
    if (cardId == null) return null;
    const subtaskId = task?.subtaskId ?? dialogContext?.subtaskId;
    return { id: cardId, subtaskId };
  }, [dialogContext, task]);

  const isSubtaskMode = activeContext?.subtaskId != null;

  const resolvedCard = useMemo(() => {
    if (activeContext == null || isSubtaskMode) return null;
    return boardItems.find((item) => item.id === activeContext.id) ?? null;
  }, [activeContext, boardItems, isSubtaskMode]);

  const resolvedSubtask = useMemo(() => {
    if (activeContext?.subtaskId == null) return null;

    if (cardView?.id === activeContext.id) {
      const fromCardView = cardView.subtasks?.find((subtask) => subtask.id === activeContext.subtaskId);
      if (fromCardView) return fromCardView;
    }

    const boardItem = boardItems.find((item) => item.id === activeContext.id);
    return boardItem?.subtasks?.find((subtask) => subtask.id === activeContext.subtaskId) ?? null;
  }, [activeContext, boardItems, cardView]);

  const assignedUserId = isSubtaskMode
    ? resolvedSubtask?.userId
      ? String(resolvedSubtask.userId)
      : null
    : resolvedCard?.assignees[0]?.id
      ? String(resolvedCard.assignees[0].id)
      : null;

  const canEdit = isActionAllowed('card_edit', memberRole);
  const isTriggerDisabled = !canEdit || isSaving;
  const hasResolvedTarget = isSubtaskMode ? resolvedSubtask != null : resolvedCard != null;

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

  const dialogTitle = isSubtaskMode ? 'Исполнитель подзадачи' : 'Назначить исполнителя';
  const dialogDescription = isSubtaskMode
    ? 'Пользователь будет добавлен в проект (если ещё не участник) и назначен исполнителем подзадачи.'
    : 'Пользователь будет добавлен в проект (если ещё не участник) и назначен исполнителем.';

  const closePopover = () => {
    onOpenChange(false);
    setSearchQuery('');
  };

  const handleAssigneeChange = async (
    cardId: number,
    subtaskId: number | undefined,
    userId: string | null,
  ) => {
    if (isSaving) return;

    setIsSaving(true);
    try {
      if (subtaskId != null) {
        await dispatch(
          updateBoardCardSubtask(cardId, subtaskId, {
            userId: userId ? Number(userId) : null,
          }),
        );
      } else {
        await dispatch(setBoardCardAssignee(cardId, userId ? Number(userId) : null));
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleSelectUnassigned = () => {
    if (activeContext == null) return;
    closePopover();
    if (assignedUserId !== null) {
      void handleAssigneeChange(activeContext.id, activeContext.subtaskId, null);
    }
  };

  const handleSelectMember = async (optionId: string) => {
    if (activeContext == null) return;
    closePopover();
    if (optionId !== assignedUserId) {
      await handleAssigneeChange(activeContext.id, activeContext.subtaskId, optionId);
    }
  };

  const handleOpenDialog = () => {
    const context = task ?? dialogContext;
    if (context) {
      setDialogContext({ id: context.id, subtaskId: context.subtaskId });
    }
    closePopover();
    setIsDialogOpen(true);
  };

  const handleDialogOpenChange = (open: boolean) => {
    setIsDialogOpen(open);
    if (!open) {
      setDialogContext(null);
    }
  };

  if (!hasResolvedTarget && !isDialogOpen) {
    return null;
  }

  return (
    <>
      {task && triggerElement ? (
        <Popover isOpen onOpenChange={(open) => !open && closePopover()}>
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
                  <p className="text-muted px-2 py-4 text-center text-sm">Никого не найдено</p>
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
          description={dialogDescription}
          isOpen={isDialogOpen}
          title={dialogTitle}
          onAssign={async (user) => {
            if (activeContext == null) return;
            await handleAssigneeChange(activeContext.id, activeContext.subtaskId, user.id.toString());
          }}
          onOpenChange={handleDialogOpenChange}
        />
      ) : null}
    </>
  );
}
