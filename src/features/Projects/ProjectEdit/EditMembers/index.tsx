'use client';

import { Button } from '@heroui/react';
import { Persons } from '@gravity-ui/icons';
import { useState } from 'react';
import { Widget } from '@heroui-pro/react';

import { DialogAddUser } from '@/features/Projects/ProjectEdit/EditMembers/DialogAddUser';
import { ProjectMembersTable } from '@/features/Projects/ProjectEdit/EditMembers/ProjectMembersTable';
import type { ProjectDetail } from '@/types/features/projects';

interface EditMembersProps {
  project: ProjectDetail;
  currentUserId: number | null;
  isProjectAdmin: boolean;
}

export function EditMembers({ project, currentUserId, isProjectAdmin }: EditMembersProps) {
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);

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

      <DialogAddUser
        projectId={project.id}
        isOpen={isAddUserOpen}
        onOpenChange={setIsAddUserOpen}
      />
    </>
  );
}
