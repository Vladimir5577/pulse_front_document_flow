'use client';

import { Button } from '@heroui/react';
import { Persons } from '@gravity-ui/icons';
import { useCallback, useMemo, useState } from 'react';

import { toast } from '@/components/Toast';
import { ProjectMembersTable } from '@/features/Projects/ProjectEdit/EditMembers/ProjectMembersTable';
import { UserAssignDialog } from '@/features/Users/modals/UserAssignDialog';
import { useAppDispatch } from '@/redux/hooks';
import { syncProjectMembers } from '@/redux/projects/projectsThunkMembers';
import type { ProjectDetail, ProjectMember } from '@/types/features/projects';
import type { UserListItem } from '@/types/features/users';

interface EditMembersProps {
  project: ProjectDetail;
  currentUserId: number | null;
  isProjectAdmin: boolean;
}

function memberToUserListItem(member: ProjectMember): UserListItem | null {
  if (member.userId == null) {
    return null;
  }

  return {
    id: member.userId,
    lastname: member.lastname ?? '',
    firstname: member.firstname ?? '',
    patronymic: member.patronymic ?? '',
    login: member.login ?? '',
    phone: '',
    profession: member.profession ?? '',
    status: null,
    statusLabel: '',
    organization: null,
    lastSeenAt: null,
    createdAt: null,
  };
}

export function EditMembers({ project, currentUserId, isProjectAdmin }: EditMembersProps) {
  const dispatch = useAppDispatch();
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);

  const initialSelectedMembers = useMemo(
    () =>
      project.members
        .map(memberToUserListItem)
        .filter((user): user is UserListItem => user != null),
    [project.members],
  );

  const handleAssignMembers = useCallback(
    async (users: UserListItem[]) => {
      const { addedCount, removedCount } = await dispatch(
        syncProjectMembers(project.id, users.map((user) => user.id)),
      );

      if (addedCount === 0 && removedCount === 0) {
        toast.info('Состав участников не изменился');
        return;
      }

      const parts: string[] = [];
      if (addedCount > 0) {
        parts.push(`добавлено: ${addedCount}`);
      }
      if (removedCount > 0) {
        parts.push(`исключено: ${removedCount}`);
      }

      toast.success(`Состав участников обновлён (${parts.join(', ')})`);
    },
    [dispatch, project.id],
  );

  return (
    <>
      <div className="flex w-full flex-col gap-4">
        {isProjectAdmin ? (
          <div className="flex justify-end">
            <Button
              className="min-w-[210px]"
              variant="primary"
              onPress={() => setIsAddUserOpen(true)}
            >
              <Persons className="size-4" />
              Изменить состав участников
            </Button>
          </div>
        ) : null}
        <ProjectMembersTable
          project={project}
          currentUserId={currentUserId}
          isProjectAdmin={isProjectAdmin}
        />
      </div>

      <UserAssignDialog
        mode="multiple"
        errorMessage="Не удалось обновить состав участников"
        isOpen={isAddUserOpen}
        title="Участники проекта"
        description=""
        initialSelectedUsers={initialSelectedMembers}
        onAssignMany={handleAssignMembers}
        onOpenChange={setIsAddUserOpen}
      />
    </>
  );
}
