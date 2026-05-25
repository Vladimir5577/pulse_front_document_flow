'use client';

import type { Key } from '@heroui/react';
import { Avatar, ListBox, Select } from '@heroui/react';
import { Plus, Xmark } from '@gravity-ui/icons';
import { useMemo, useState } from 'react';
import { ButtonIcon } from '@/components/ButtonIcon';
import { formatProjectMemberName } from '@/features/Projects/ProjectEdit/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setBoardCardAssignee } from '@/redux/projects/projectsThunkCards';
import type { ProjectMember } from '@/types/features/projects';
import { DialogAddCardAssignee } from './DialogAddCardAssignee';
import { InfoFieldLabel } from './components/InfoFieldLabel';
import { InfoFieldRow } from './components/InfoFieldRow';

const UNASSIGNED_VALUE = '';

function memberUserId(member: ProjectMember): number | null {
  return member.userId;
}

export function EditInfoExecutor() {
  const dispatch = useAppDispatch();
  const cardId = useAppSelector((state) => state.projects.cardView.cardId);
  const assignees = useAppSelector((state) => state.projects.cardView.data?.assignees ?? []);
  const members = useAppSelector((state) => state.projects.view.data?.members ?? []);
  const [isSaving, setIsSaving] = useState(false);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);

  const assignee = assignees[0] ?? null;
  const selectValue = assignee ? String(assignee.id) : UNASSIGNED_VALUE;

  const memberOptions = useMemo(
    () =>
      members
        .map((member) => {
          const userId = memberUserId(member);
          if (userId == null) return null;
          return {
            id: String(userId),
            label: formatProjectMemberName(member),
          };
        })
        .filter((option): option is { id: string; label: string } => option != null),
    [members],
  );

  const saveAssignee = async (userId: number | null) => {
    if (cardId == null || isSaving) return;

    const currentId = assignee?.id ?? null;
    if (currentId === userId) return;

    setIsSaving(true);
    try {
      await dispatch(setBoardCardAssignee(cardId, userId));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSelectChange = (key: Key | null) => {
    const nextKey = key == null ? UNASSIGNED_VALUE : String(key);
    if (nextKey === UNASSIGNED_VALUE) {
      void saveAssignee(null);
      return;
    }

    void saveAssignee(Number(nextKey));
  };

  return (
    <div>
      <InfoFieldLabel>Исполнитель</InfoFieldLabel>
      <InfoFieldRow isSaving={isSaving}>
        <div className="flex w-full flex-col gap-2">
          <div className="flex items-center gap-2">
            <Select
              aria-label="Исполнитель"
              className="min-w-0 flex-1"
              isDisabled={isSaving || cardId == null}
              placeholder="Не назначен"
              value={selectValue}
              variant="secondary"
              onChange={handleSelectChange}
            >
              <Select.Trigger>
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox>
                  <ListBox.Item id={UNASSIGNED_VALUE} textValue="Не назначен">
                    Не назначен
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                  {memberOptions.map((option) => (
                    <ListBox.Item key={option.id} id={option.id} textValue={option.label}>
                      {option.label}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>

            <ButtonIcon
              label="Добавить участника в проект"
              isDisabled={isSaving || cardId == null}
              size="sm"
              variant="secondary"
              onPress={() => setIsAddDialogOpen(true)}
            >
              <Plus className="size-4" />
            </ButtonIcon>
          </div>
        </div>
      </InfoFieldRow>

      {cardId != null ? (
        <DialogAddCardAssignee
          cardId={cardId}
          isOpen={isAddDialogOpen}
          onOpenChange={setIsAddDialogOpen}
        />
      ) : null}
    </div>
  );
}
