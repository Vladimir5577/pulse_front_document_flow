'use client';

import { Check, ChevronDown, Plus } from '@gravity-ui/icons';
import { Avatar, Popover, SearchField, Tooltip } from '@heroui/react';
import React, { useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { UserAssignDialog } from '@/features/Users/modals/UserAssignDialog';

export interface UserAssignMemberOption {
  id: string;
  label: string;
  avatarUrl: string | null;
}

interface UserAssignProps {
  ariaLabel: string;
  canEdit: boolean;
  dialogTitle?: string;
  dialogDescription?: string;
  isDisabled?: boolean;
  memberOptions: UserAssignMemberOption[];
  assignedUserId: string | null;
  assignedUserName: string | null;
  onAssigneeChange: (userId: string | null) => void;

  className?: string;
  disableTooltip?: boolean;
}

const optionButtonClassName =
  'hover:bg-default flex w-full min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50';

export function UserAssign({
  ariaLabel,
  canEdit,
  dialogTitle = '',
  dialogDescription,
  isDisabled = false,
  memberOptions,
  assignedUserId,
  assignedUserName,
  onAssigneeChange,
  className = '',
  disableTooltip = false
}: UserAssignProps) {
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const isTriggerDisabled = !canEdit || isDisabled;

  const filteredMemberOptions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return memberOptions;
    }
    return memberOptions.filter((option) => option.label.toLowerCase().includes(query));
  }, [memberOptions, searchQuery]);

  const handlePopoverOpenChange = (open: boolean) => {
    setIsPopoverOpen(open);
    if (!open) {
      setSearchQuery('');
    }
  };

  const handleSelectUnassigned = () => {
    if (assignedUserId !== null) {
      onAssigneeChange(null);
    }
    setIsPopoverOpen(false);
  };

  const handleSelectMember = async (optionId: string) => {
    const userId = optionId;
    if (userId !== assignedUserId) {
      onAssigneeChange(userId);
    }
    setIsPopoverOpen(false);
  };

  const handleOpenDialog = () => {
    setIsPopoverOpen(false);
    setIsDialogOpen(true);
  };

  return (
    <>
      <Popover isOpen={isPopoverOpen} onOpenChange={handlePopoverOpenChange}>
        <Popover.Trigger className={`${className}`}>
          <Tooltip delay={200} isDisabled={disableTooltip}>
            <Tooltip.Trigger
              aria-label={ariaLabel}
              className={`
                flex h-9 min-h-9 w-full shrink-0 items-center justify-between gap-2
                rounded-xl bg-default hover:bg-default-hover px-3 py-1 text-foreground
                hover:border-default-hover
                ${isTriggerDisabled ? 'pointer-events-none opacity-50' : ''}
              `}
            >
              <span className="flex min-w-0 flex-1 items-center gap-1.5 text-left">
                {assignedUserName ? (
                  <span className="truncate">{assignedUserName}</span>
                ) : (
                  <span className="truncate">Не назначен</span>
                )}
              </span>
              <ChevronDown
                className={`size-4 shrink-0 opacity-60 transition-transform ${
                  isPopoverOpen ? 'rotate-180' : ''
                }`}
              />
            </Tooltip.Trigger>
            <Tooltip.Content>{dialogTitle}</Tooltip.Content>
          </Tooltip>
        </Popover.Trigger>
        <Popover.Content className="min-w-70 w-[var(--trigger-width)] max-w-full p-1 rounded-xl" placement="bottom start">
          <Popover.Dialog className="p-0">
            <div className="flex items-center gap-0.5 p-0.5">
              <SearchField
                aria-label="Поиск пользователя"
                className="min-w-0 flex-1 mb-2"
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
                  isDisabled={isDisabled}
                  size="sm"
                  variant="ghost"
                  onPress={handleOpenDialog}
                >
                  <Plus className="size-4" />
                </ButtonIcon>
              ) : null}
            </div>
            <div className="max-h-[200px] sm:max-h-[300px] overflow-y-auto">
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
                const isActive = assignedUserId != null && String(assignedUserId) === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    disabled={isTriggerDisabled}
                    className={optionButtonClassName}
                    onClick={() => handleSelectMember(option.id)}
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

      {canEdit ? (
        <UserAssignDialog
          description={dialogDescription}
          isOpen={isDialogOpen}
          title={dialogTitle}
          onAssign={async (user) => {
            await handleSelectMember(user.id.toString());
          }}
          onOpenChange={setIsDialogOpen}
        />
      ) : null}
    </>
  );
}
