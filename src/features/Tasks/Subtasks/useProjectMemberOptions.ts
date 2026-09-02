'use client';

import { useMemo } from 'react';
import { formatProjectMemberName } from '@/features/Projects/ProjectEdit/utils';
import { useAppSelector } from '@/redux/hooks';

export interface UserAssignMemberOption {
  id: string;
  label: string;
  avatarUrl: string | null;
}

/** Участники проекта в формате опций для выбора исполнителя (UserAssign). */
export function useProjectMemberOptions(): UserAssignMemberOption[] {
  const members = useAppSelector(
    (state) => state.tasks.members,
  );

  return useMemo(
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
}
