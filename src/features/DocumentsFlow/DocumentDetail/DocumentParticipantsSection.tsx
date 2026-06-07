'use client';

import { Button, Chip } from '@heroui/react';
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
      <Widget.Content className="flex flex-col gap-4 !overflow-visible">
        <div className="flex flex-col gap-2">
          <h3 className="text-foreground text-sm font-semibold">Пользователи исполнители</h3>
          {executorUsers.length === 0 ? (
            <p className="text-muted text-sm">Исполнители не назначены</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {executorUsers.map((row) => (
                <li
                  key={row.recipientId}
                  className="bg-default/40 text-foreground rounded-full px-3 py-1 text-sm"
                >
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
            <ul className="flex flex-col gap-2">
              {recipients.map((row) => {
                const statusColor = resolveDocumentStatusChipColor(row.status, row.statusLabel);
                return (
                  <li
                    key={row.recipientId}
                    className="border-border flex flex-col gap-2 rounded-xl border p-3"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-foreground text-sm font-medium">
                        {fmt(row.user?.fullName)}
                      </span>
                      {row.statusLabel ? (
                        <Chip color={statusColor} size="sm" variant="soft">
                          {row.statusLabel}
                        </Chip>
                      ) : (
                        <span className="text-muted text-sm">—</span>
                      )}
                    </div>
                    <Button className="w-fit" isDisabled size="sm" variant="outline">
                      Посмотреть историю
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </Widget.Content>
    </Widget>
  );
}
