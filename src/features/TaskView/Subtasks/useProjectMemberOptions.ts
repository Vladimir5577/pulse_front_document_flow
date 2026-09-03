'use client';

import { useMemo } from 'react';
import { formatProjectMemberName } from '@/features/Projects/ProjectEdit/utils';
import { useAppSelector } from '@/redux/hooks';
import type { ProjectMember } from '@/types/features/projects';

const EMPTY_MEMBERS: ProjectMember[] = [];

export interface UserAssignMemberOption {
  id: string;
  label: string;
  avatarUrl: string | null;
}

export function useProjectMemberOptions(): UserAssignMemberOption[] {
  const members = useAppSelector((state) =>
    state.taskView.context.projectId != null
      ? state.taskView.context.members
      : (state.projects.view.data?.members ?? EMPTY_MEMBERS),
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
