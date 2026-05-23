'use client';

import { Chip, ListBox, Select, Table } from '@heroui/react';
import { PersonXmark } from '@gravity-ui/icons';
import { toast } from '@/components/Toast';

import { IconButton } from '@/features/AppSidebar/IconButton';
import { KANBAN_MEMBER_ROLES, PROJECT_MUTATION_UNAVAILABLE } from '@/features/Projects/ProjectEdit/constants';
import { formatProjectMemberName } from '@/features/Projects/ProjectEdit/utils';
import type { ProjectDetail, ProjectMember } from '@/types/features/projects';

interface ProjectMembersTableProps {
  project: ProjectDetail;
  currentUserId: number | null;
  isProjectAdmin: boolean;
}

function canChangeMemberRole(member: ProjectMember): boolean {
  return !member.isOwner;
}

function canRemoveMember(member: ProjectMember, currentUserId: number | null): boolean {
  if (member.isOwner) return false;
  if (currentUserId != null && member.userId === currentUserId) return false;
  return true;
}

export function ProjectMembersTable({
  project,
  currentUserId,
  isProjectAdmin,
}: ProjectMembersTableProps) {
  const members = project.members;

  const handleRoleChange = () => {
    toast.info(PROJECT_MUTATION_UNAVAILABLE);
  };

  const handleRemoveMember = (member: ProjectMember) => {
    const name = formatProjectMemberName(member);
    if (
      !window.confirm(
        `Исключить участника из проекта?\n\n${name} будет снят со всех задач и подзадач.`,
      )
    ) {
      return;
    }
    toast.info(PROJECT_MUTATION_UNAVAILABLE);
  };

  if (members.length === 0) {
    return <p className="text-muted text-sm">Нет участников в проекте.</p>;
  }

  return (
    <Table variant="primary">
      <Table.ScrollContainer>
        <Table.Content aria-label="Участники проекта" className="min-w-[640px]">
          <Table.Header
            columns={[
              { id: 'user', name: 'Пользователь' },
              { id: 'profession', name: 'Профессия' },
              { id: 'role', name: 'Роль' },
              ...(isProjectAdmin ? [{ id: 'actions', name: 'Действия', className: 'w-[100px] text-end' }] : []),
            ]}
          >
            {(column) => (
              <Table.Column
                isRowHeader={column.id === 'user'}
                className={'className' in column ? column.className : undefined}
              >
                {column.name}
              </Table.Column>
            )}
          </Table.Header>
          <Table.Body>
            {members.map((member, index) => (
              <Table.Row
                key={member.userId ?? `member-${index}`}
                id={String(member.userId ?? index)}
                className={index === members.length - 1 ? '[&_td]:border-b-0' : ''}
              >
                <Table.Cell>{formatProjectMemberName(member)}</Table.Cell>
                <Table.Cell>
                  <span className="text-muted text-sm">{member.profession?.trim() || '—'}</span>
                </Table.Cell>
                <Table.Cell>
                  {isProjectAdmin && canChangeMemberRole(member) ? (
                    <Select
                      aria-label="Роль участника"
                      className="max-w-[220px]"
                      value={member.role ?? undefined}
                      variant="secondary"
                      onChange={handleRoleChange}
                    >
                      <Select.Trigger>
                        <Select.Value />
                        <Select.Indicator />
                      </Select.Trigger>
                      <Select.Popover>
                        <ListBox>
                          {KANBAN_MEMBER_ROLES.map((role) => (
                            <ListBox.Item key={role.value} id={role.value} textValue={role.label}>
                              {role.label}
                              <ListBox.ItemIndicator />
                            </ListBox.Item>
                          ))}
                        </ListBox>
                      </Select.Popover>
                    </Select>
                  ) : (
                    <Chip size="sm" variant="secondary">
                      {member.roleLabel ?? '—'}
                    </Chip>
                  )}
                </Table.Cell>
                {isProjectAdmin ? (
                  <Table.Cell className="text-end">
                    {canRemoveMember(member, currentUserId) ? (
                      <IconButton
                        label="Исключить из проекта"
                        size="sm"
                        variant="danger"
                        onPress={() => handleRemoveMember(member)}
                      >
                        <PersonXmark className="size-4" />
                      </IconButton>
                    ) : null}
                  </Table.Cell>
                ) : null}
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
    </Table>
  );
}
