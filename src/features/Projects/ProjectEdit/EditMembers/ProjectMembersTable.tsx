'use client';

import type { Key } from '@heroui/react';
import { Chip, ListBox, Select, Spinner, Table } from '@heroui/react';
import { PersonXmark } from '@gravity-ui/icons';
import { useEffect, useMemo, useState } from 'react';
import { toast } from '@/components/Toast';

import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { Pagination } from '@/components/Pagination';
import { KANBAN_MEMBER_ROLES } from '@/features/Projects/ProjectEdit/constants';
import { formatProjectMemberName } from '@/features/Projects/ProjectEdit/utils';
import { useAppDispatch } from '@/redux/hooks';
import {
  removeProjectMember,
  updateProjectMemberRole,
} from '@/redux/projects/thunks/members';
import type { ProjectDetail, ProjectMember } from '@/types/features/projects';

const PAGE_SIZE = 10;

interface ProjectMembersTableProps {
  project: ProjectDetail;
  currentUserId: number | null;
  isProjectAdmin: boolean;
  search?: string;
}

function memberMatchesSearch(member: ProjectMember, query: string): boolean {
  const haystack = [
    formatProjectMemberName(member),
    member.login,
    member.profession,
    member.roleLabel,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return haystack.includes(query);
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
  search = '',
}: ProjectMembersTableProps) {
  const dispatch = useAppDispatch();
  const confirmDialog = useConfirm();
  const [updatingMemberUserId, setUpdatingMemberUserId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const query = search.trim().toLowerCase();
  const members = useMemo(() => {
    if (!query) return project.members;
    return project.members.filter((member) => memberMatchesSearch(member, query));
  }, [project.members, query]);
  const totalPages = Math.max(1, Math.ceil(members.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageMembers = members.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [query]);

  const handleRoleChange = async (member: ProjectMember, role: string) => {
    if (member.userId == null || updatingMemberUserId != null) {
      return;
    }

    if (member.role === role) {
      return;
    }

    setUpdatingMemberUserId(member.userId);

    try {
      await dispatch(updateProjectMemberRole(project.id, member.userId, role));
    } catch (e: unknown) {
      if (e instanceof Error && e.message.includes('Request failed')) {
        return;
      }
      if (e instanceof Error) {
        toast.info(e.message);
      }
    } finally {
      setUpdatingMemberUserId(null);
    }
  };

  const handleRemoveMember = async (member: ProjectMember) => {
    if (member.userId == null || updatingMemberUserId != null) {
      return;
    }

    const name = formatProjectMemberName(member);
    const confirmed = await confirmDialog({
      title: 'Исключить участника из проекта?',
      message: `${name} будет снят со всех задач и подзадач.`,
      confirmLabel: 'Исключить',
      danger: true,
    });
    if (!confirmed) return;

    setUpdatingMemberUserId(member.userId);

    try {
      await dispatch(removeProjectMember(project.id, member.userId));
      toast.success('Участник исключён из проекта');
    } catch (e: unknown) {
      if (e instanceof Error && e.message.includes('Request failed')) {
        return;
      }
      if (e instanceof Error) {
        toast.info(e.message);
      }
    } finally {
      setUpdatingMemberUserId(null);
    }
  };

  if (members.length === 0) {
    return (
      <p className="text-muted text-sm">
        {query ? 'Никого не найдено.' : 'Нет участников в проекте.'}
      </p>
    );
  }

  return (
    <div className="flex w-full flex-col gap-4">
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
              {pageMembers.map((member, index) => {
                const isMemberUpdating =
                  member.userId != null && updatingMemberUserId === member.userId;

                return (
                  <Table.Row
                    key={member.userId ?? `member-${index}`}
                    id={String(member.userId ?? index)}
                    className={index === pageMembers.length - 1 ? '[&_td]:border-b-0' : ''}
                  >
                    <Table.Cell>{formatProjectMemberName(member)}</Table.Cell>
                    <Table.Cell>
                      <span className="text-muted text-sm">{member.profession?.trim() || '—'}</span>
                    </Table.Cell>
                    <Table.Cell>
                      {isProjectAdmin && canChangeMemberRole(member) ? (
                        <>
                          <Select
                            aria-label="Роль участника"
                            className={'max-w-[220px] min-w-[220px] ' + (isMemberUpdating ? ' invisible' : '')}
                            value={member.role ?? undefined}
                            variant="secondary"
                            isDisabled={updatingMemberUserId != null}
                            onChange={(key: Key | null) => {
                              if (key != null) {
                                void handleRoleChange(member, String(key));
                              }
                            }}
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
                          {isMemberUpdating ? (
                            <div className="flex items-center gap-4 absolute top-[calc(50%-8px)]">
                              <Spinner size="sm" color="accent" />
                            </div>
                          ) : null}
                        </>
                      ) : (
                        <Chip size="sm" variant="secondary">
                          {member.roleLabel ?? '—'}
                        </Chip>
                      )}
                    </Table.Cell>
                    {isProjectAdmin ? (
                      <Table.Cell className="text-end">
                        {canRemoveMember(member, currentUserId) ? (
                          <ButtonIcon
                            label="Исключить из проекта"
                            size="sm"
                            variant="danger"
                            isDisabled={isMemberUpdating || updatingMemberUserId != null}
                            onPress={() => void handleRemoveMember(member)}
                          >
                            {isMemberUpdating ? (
                              <Spinner size="sm" color="current" />
                            ) : (
                              <PersonXmark className="size-4" />
                            )}
                          </ButtonIcon>
                        ) : null}
                      </Table.Cell>
                    ) : null}
                  </Table.Row>
                );
              })}
            </Table.Body>
          </Table.Content>
        </Table.ScrollContainer>
      </Table>

      {totalPages > 1 ? (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={members.length}
          itemsPerPage={PAGE_SIZE}
          onPageChange={setPage}
        />
      ) : null}
    </div>
  );
}
