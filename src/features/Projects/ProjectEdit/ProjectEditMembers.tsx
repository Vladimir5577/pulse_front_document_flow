'use client';

import { Button, Label, ListBox, Select, Spinner, Table } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type Key } from 'react';
import { toast } from '@/components/Toast';

import { BackLink } from '@/components/BackLink';
import { KANBAN_MEMBER_ROLES, PROJECT_MUTATION_UNAVAILABLE } from '@/features/Projects/ProjectEdit/constants';
import { formatProjectMemberName } from '@/features/Projects/ProjectEdit/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { resetProjectView } from '@/redux/projects/projectsSlice';
import { fetchProjectById } from '@/redux/projects/projectsThunk';
import type { ProjectMember } from '@/types/features/projects';
import { Widget } from '@heroui-pro/react';

interface ProjectEditMembersProps {
  id: number;
}

interface EditableMember {
  userId: number;
  name: string;
  role: string;
  isOwner: boolean;
}

function toEditableMembers(members: ProjectMember[]): EditableMember[] {
  return members
    .filter((member): member is ProjectMember & { userId: number } => member.userId != null)
    .map((member) => ({
      userId: member.userId,
      name: formatProjectMemberName(member),
      role: member.role ?? 'KANBAN_EDITOR',
      isOwner: member.isOwner,
    }));
}

export default function ProjectEditMembers({ id }: ProjectEditMembersProps) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { data: project, loading, error } = useAppSelector((state) => state.projects.view);
  const [members, setMembers] = useState<EditableMember[]>([]);

  useEffect(() => {
    void dispatch(fetchProjectById(id));
    return () => {
      dispatch(resetProjectView());
    };
  }, [dispatch, id]);

  useEffect(() => {
    if (!project || project.id !== id) return;
    setMembers(toEditableMembers(project.members));
  }, [project, id]);

  const ownerIds = useMemo(
    () => new Set(members.filter((member) => member.isOwner).map((member) => member.userId)),
    [members],
  );

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center p-6">
        <Spinner size="lg" color="accent" />
      </div>
    );
  }

  if (error || !project || project.id !== id) {
    return (
      <div className="flex flex-col gap-4 p-2 md:p-6">
        <BackLink href={`/projects/${id}/edit`} title="К проекту" />
        <p className="text-muted">{error ?? 'Проект не найден'}</p>
      </div>
    );
  }

  if (!project.isProjectAdmin) {
    return (
      <div className="flex flex-col gap-4 p-2 md:p-6">
        <BackLink href={`/projects/${id}`} title="К канбану" />
        <p className="text-muted">Недостаточно прав для редактирования участников.</p>
      </div>
    );
  }

  const handleRoleChange = (userId: number, role: string) => {
    setMembers((prev) =>
      prev.map((member) => (member.userId === userId ? { ...member, role } : member)),
    );
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    toast.info(PROJECT_MUTATION_UNAVAILABLE);
  };

  const handlePickByOrganizations = () => {
    toast.info('Выбор участников по организациям будет доступен после подключения API.');
  };

  return (
    <div className="flex flex-col gap-4 p-2 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-foreground text-xl font-semibold md:text-2xl">
          Редактирование участников проекта
        </h1>
        <BackLink href={`/projects/${id}/edit`} title="К проекту" />
      </div>

      <Widget className="w-full">
        <Widget.Header>
          <Widget.Title>{project.name}</Widget.Title>
        </Widget.Header>
        <Widget.Content>
          <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
            <div className="flex flex-col gap-2">
              <Label>Участники проекта</Label>
              <p className="text-muted text-sm">
                Нажмите кнопку ниже, чтобы выбрать участников по организациям (после подключения API).
              </p>
              <Button type="button" variant="secondary" onPress={handlePickByOrganizations}>
                Выбрать по организациям
              </Button>
            </div>

            <div>
              <Label className="mb-2 block">Роли участников</Label>
              <Table variant="primary">
                <Table.ScrollContainer>
                  <Table.Content aria-label="Роли участников" className="min-w-[480px]">
                    <Table.Header
                      columns={[
                        { id: 'name', name: 'Участник' },
                        { id: 'role', name: 'Роль', className: 'w-[240px]' },
                      ]}
                    >
                      {(column) => (
                        <Table.Column
                          isRowHeader={column.id === 'name'}
                          className={'className' in column ? column.className : undefined}
                        >
                          {column.name}
                        </Table.Column>
                      )}
                    </Table.Header>
                    <Table.Body>
                      {members.map((member, index) => (
                        <Table.Row
                          key={member.userId}
                          id={String(member.userId)}
                          className={index === members.length - 1 ? '[&_td]:border-b-0' : ''}
                        >
                          <Table.Cell>{member.name}</Table.Cell>
                          <Table.Cell>
                            {member.isOwner || ownerIds.has(member.userId) ? (
                              <span className="text-muted text-sm">Администратор канбан</span>
                            ) : (
                              <Select
                                aria-label={`Роль: ${member.name}`}
                                className="w-full max-w-[220px]"
                                value={member.role}
                                variant="secondary"
                                onChange={(key: Key | null) => {
                                  if (key != null) {
                                    handleRoleChange(member.userId, String(key));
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
                                      <ListBox.Item
                                        key={role.value}
                                        id={role.value}
                                        textValue={role.label}
                                      >
                                        {role.label}
                                        <ListBox.ItemIndicator />
                                      </ListBox.Item>
                                    ))}
                                  </ListBox>
                                </Select.Popover>
                              </Select>
                            )}
                          </Table.Cell>
                        </Table.Row>
                      ))}
                    </Table.Body>
                  </Table.Content>
                </Table.ScrollContainer>
              </Table>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <Button type="submit" variant="primary">
                Сохранить
              </Button>
              <Button variant="tertiary" onPress={() => router.push(`/projects/${id}/edit`)}>
                Отмена
              </Button>
            </div>
          </form>
        </Widget.Content>
      </Widget>
    </div>
  );
}
