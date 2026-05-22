'use client';

import { Shield } from '@gravity-ui/icons';
import { Spinner, Table } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useEffect } from 'react';

import { fetchUsersRolesList } from '@/redux/users/usersThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

const TABLE_COLUMNS = [
  { id: 'position', name: '№', className: 'w-[56px]' },
  { id: 'name', name: 'Системное имя', className: 'min-w-[200px]' },
  { id: 'label', name: 'Название', className: 'min-w-[240px]' },
] as const;

export default function Roles() {
  const dispatch = useAppDispatch();
  const { rolesList, rolesListLoading, rolesListError } = useAppSelector((state) => state.users);

  useEffect(() => {
    void dispatch(fetchUsersRolesList());
  }, [dispatch]);

  const renderTableBody = () => {
    if (rolesListLoading && rolesList.length === 0) {
      return (
        <div className="flex justify-center py-16">
          <Spinner size="lg" color="accent" />
        </div>
      );
    }

    if (!rolesListLoading && rolesList.length === 0) {
      return (
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <Shield className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>Роли не найдены</EmptyState.Title>
            <EmptyState.Description>
              Список ролей появится здесь после синхронизации с базой данных.
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <Table variant="primary">
        <Table.ScrollContainer>
          <Table.Content aria-label="Роли" className="min-w-[480px]">
            <Table.Header columns={[...TABLE_COLUMNS]}>
              {(column) => (
                <Table.Column
                  isRowHeader={column.id === 'name'}
                  className={column.className}
                >
                  {column.name}
                </Table.Column>
              )}
            </Table.Header>
            <Table.Body>
              {rolesList.map((role, index) => (
                <Table.Row
                  key={role.id}
                  id={String(role.id)}
                  className={index === rolesList.length - 1 ? '[&_td]:border-b-0' : ''}
                >
                  <Table.Cell>
                    <span className="text-muted text-sm">{index + 1}</span>
                  </Table.Cell>
                  <Table.Cell>
                    <code className="text-foreground text-sm">{role.name}</code>
                  </Table.Cell>
                  <Table.Cell>
                    <span className="text-foreground text-sm">{role.label}</span>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Content>
        </Table.ScrollContainer>
      </Table>
    );
  };

  return (
    <div className="p-2 md:p-6">
      <Widget className="w-full">
        <Widget.Header className="flex h-auto flex-col items-start gap-2 py-3">
          <Widget.Description className="shrink-0">
            Всего ролей: { (!rolesListLoading && !rolesListError) ? rolesList.length : ''}
          </Widget.Description>
        </Widget.Header>

        {rolesListError ? (
          <div className="text-danger px-4 pb-2 text-sm" role="alert">
            {rolesListError}
          </div>
        ) : null}

        <Widget.Content className="bg-transparent p-0 shadow-none [box-shadow:none]">
          {renderTableBody()}
        </Widget.Content>
      </Widget>
    </div>
  );
}
