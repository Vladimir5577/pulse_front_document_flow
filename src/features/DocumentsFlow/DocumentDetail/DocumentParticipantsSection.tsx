'use client';

import { Button, Chip, Table } from '@heroui/react';
import { Widget } from '@heroui-pro/react';

import type { DocumentRecipientRowDto } from '@/types/features/documentsFlow';

import { resolveDocumentStatusChipColor } from './documentStatusColors';
import { fmt } from './documentDetailUtils';

type DocumentParticipantsSectionProps = {
  executors: DocumentRecipientRowDto[];
  recipients: DocumentRecipientRowDto[];
};

export function DocumentParticipantsSection({
  executors,
  recipients,
}: DocumentParticipantsSectionProps) {
  const executorUsers = executors.filter((row) => row.user);

  return (
    <Widget className="w-full">
      <Widget.Header>
        <Widget.Title>Участники документа</Widget.Title>
      </Widget.Header>
      <Widget.Content className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h3 className="text-foreground text-sm font-semibold">Пользователи исполнители</h3>
          {executorUsers.length === 0 ? (
            <p className="text-muted text-sm">Исполнители не назначены</p>
          ) : (
            <ul className="flex flex-col gap-1">
              {executorUsers.map((row) => (
                <li key={row.recipientId} className="text-foreground text-sm">
                  {fmt(row.user?.fullName)}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="text-foreground text-sm font-semibold">Пользователи получатели</h3>
          {recipients.length === 0 ? (
            <p className="text-muted text-sm">Получатели не назначены</p>
          ) : (
            <Table variant="primary">
              <Table.ScrollContainer>
                <Table.Content aria-label="Получатели документа" className="min-w-[480px]">
                  <Table.Header>
                    <Table.Column isRowHeader className="min-w-[200px]">
                      ФИО
                    </Table.Column>
                    <Table.Column className="min-w-[140px]">Статус</Table.Column>
                    <Table.Column className="w-[160px]"> </Table.Column>
                  </Table.Header>
                  <Table.Body>
                    {recipients.map((row, index) => {
                      const statusColor = resolveDocumentStatusChipColor(row.status, row.statusLabel);
                      return (
                        <Table.Row
                          key={row.recipientId}
                          id={String(row.recipientId)}
                          className={index === recipients.length - 1 ? '[&_td]:border-b-0' : ''}
                        >
                          <Table.Cell>
                            <span className="text-foreground text-sm font-medium">
                              {fmt(row.user?.fullName)}
                            </span>
                          </Table.Cell>
                          <Table.Cell>
                            {row.statusLabel ? (
                              <Chip color={statusColor} size="sm" variant="soft">
                                {row.statusLabel}
                              </Chip>
                            ) : (
                              <span className="text-muted text-sm">—</span>
                            )}
                          </Table.Cell>
                          <Table.Cell>
                            <Button isDisabled size="sm" variant="outline">
                              Посмотреть историю
                            </Button>
                          </Table.Cell>
                        </Table.Row>
                      );
                    })}
                  </Table.Body>
                </Table.Content>
              </Table.ScrollContainer>
            </Table>
          )}
        </div>
      </Widget.Content>
    </Widget>
  );
}
