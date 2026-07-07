'use client';

import { Button } from '@heroui/react';
import { Persons } from '@gravity-ui/icons';
import { useCallback, useState } from 'react';
import { Widget } from '@heroui-pro/react';

import { toast } from '@/components/Toast';
import { ProjectMembersTable } from '@/features/Projects/ProjectEdit/EditMembers/ProjectMembersTable';
import { UserAssignDialog } from '@/features/Users/modals/UserAssignDialog';
import { useAppDispatch } from '@/redux/hooks';
import { addProjectMember } from '@/redux/projects/projectsThunkMembers';
import type { ProjectDetail } from '@/types/features/projects';
import type { UserListItem } from '@/types/features/users';

interface EditMembersProps {
  project: ProjectDetail;
  currentUserId: number | null;
  isProjectAdmin: boolean;
}

export function EditMembers({ project, currentUserId, isProjectAdmin }: EditMembersProps) {
  const dispatch = useAppDispatch();
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);

  const handleAssignMember = useCallback(
    async (user: UserListItem) => {
      await dispatch(addProjectMember(project.id, user.id));
      toast.success('Участник добавлен');
    },
    [dispatch, project.id],
  );

  return (
    <>
      <Widget className="w-full">
        <Widget.Header>
          <Widget.Title>Участники проекта</Widget.Title>
        </Widget.Header>
        <Widget.Content>
          <ProjectMembersTable
            project={project}
            currentUserId={currentUserId}
            isProjectAdmin={isProjectAdmin}
          />
        </Widget.Content>
        {isProjectAdmin ? (
          <Widget.Footer className="justify-end">
            <Button
              className="min-w-[210px]"
              variant="primary"
              onPress={() => setIsAddUserOpen(true)}
            >
              <Persons className="size-4" />
              Добавить участника
            </Button>
          </Widget.Footer>
        ) : null}
      </Widget>

      <UserAssignDialog
        errorMessage="Не удалось добавить участника"
        isOpen={isAddUserOpen}
        title="Добавление участника проекта"
        onAssign={handleAssignMember}
        onOpenChange={setIsAddUserOpen}
      />
    </>
  );
}
