'use client';

import { useMemo, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setBoardCardAssignee } from '@/redux/projects/projectsThunkCards';
import { formatProjectMemberName } from '@/features/Projects/ProjectEdit/utils';
import { UserAssign, type UserAssignMemberOption } from '../UserAssign';
import { InfoFieldLabel } from './components/InfoFieldLabel';
import { InfoFieldRow } from './components/InfoFieldRow';

export function EditInfoExecutor() {
  const dispatch = useAppDispatch();
  const cardId = useAppSelector((state) => state.projects.cardView.cardId);
  const assignees = useAppSelector((state) => state.projects.cardView.data?.assignees ?? []);
  const members = useAppSelector((state) => state.projects.view.data?.members ?? []);
  const canEdit = useAppSelector((state) => state.projects.view.data?.memberRole ?? false);

  const [isSaving, setIsSaving] = useState(false);

  const assignee = assignees[0] ?? null;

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

  const handleAssigneeChange = async (userId: string | null) => {
    if (!cardId || isSaving) {
      return;
    }

    setIsSaving(true);

    try {
      await dispatch(setBoardCardAssignee(cardId, userId ? Number(userId) : null));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div>
      <InfoFieldLabel>Исполнитель</InfoFieldLabel>
      <InfoFieldRow isSaving={isSaving}>
        <UserAssign
          disableTooltip
          ariaLabel="Исполнитель"
          className="w-full text-sm"
          canEdit={!!canEdit}
          dialogDescription="Пользователь будет добавлен в проект (если ещё не участник) и назначен исполнителем."
          dialogTitle="Назначить исполнителя"
          isDisabled={isSaving || cardId == null}
          memberOptions={memberOptions}
          assignedUserId={assignee?.id ? String(assignee?.id) : null}
          assignedUserName={assignee?.name ?? null}
          onAssigneeChange={handleAssigneeChange}
        />
      </InfoFieldRow>
    </div>
  );
}
