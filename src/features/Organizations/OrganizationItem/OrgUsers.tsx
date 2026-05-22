'use client';

import { Chip, Table } from '@heroui/react';
import { Widget } from '@heroui-pro/react';

import type { OrganizationUser } from '@/types/features/organizations';

function fmt(value: string | null | undefined): string {
  return value?.trim() || '—';
}

interface OrgUsersProps {
  users: OrganizationUser[];
}

export function OrgUsers({ users }: OrgUsersProps) {
  return (
    <Widget className="w-full">
      <Widget.Header className="flex items-center gap-2">
        <Widget.Title>Работники подразделения ({users.length})</Widget.Title>
      </Widget.Header>
      <Widget.Content className="bg-transparent p-0 shadow-none [box-shadow:none]">
        {users.length === 0 ? (
          <div className="text-muted p-4 text-sm">В организации пока нет пользователей.</div>
        ) : (
          <Table variant="primary">
            <Table.ScrollContainer>
              <Table.Content aria-label="Работники" className="min-w-[560px]">
                <Table.Header>
                  <Table.Column isRowHeader className="w-[40%]">ФИО</Table.Column>
                  <Table.Column className="w-[35%]">Профессия</Table.Column>
                  <Table.Column className="w-[25%]">Статус</Table.Column>
                </Table.Header>
                <Table.Body>
                  {users.map((user, index) => (
                    <Table.Row
                      key={user.id}
                      id={String(user.id)}
                      className={index === users.length - 1 ? '[&_td]:border-b-0' : ''}
                    >
                      <Table.Cell>
                        <span className="text-foreground text-sm font-medium">
                          {user.fullName || '—'}
                        </span>
                      </Table.Cell>
                      <Table.Cell>
                        <span className="text-muted text-sm">{fmt(user.profession)}</span>
                      </Table.Cell>
                      <Table.Cell>
                        {user.statusLabel ? (
                          <Chip size="sm" variant="secondary" className="max-w-[140px] whitespace-normal">
                            {user.statusLabel}
                          </Chip>
                        ) : (
                          <span className="text-muted text-sm">—</span>
                        )}
                      </Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table.Content>
            </Table.ScrollContainer>
          </Table>
        )}
      </Widget.Content>
    </Widget>
  );
}
