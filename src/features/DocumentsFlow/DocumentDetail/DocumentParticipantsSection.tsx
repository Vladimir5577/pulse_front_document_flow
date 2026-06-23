'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@heroui/react';
import { Widget } from '@heroui-pro/react';

import type { DocumentFlowDirection, DocumentRecipientRowDto } from '@/types/features/documentsFlow';

import { ParticipantUserChip } from './ParticipantUserChip';
import { fmt } from './documentDetailUtils';
import { buildDocumentHistoryUrl } from '../DocumentHistory/documentHistoryUtils';

type DocumentParticipantsSectionProps = {
  executors: DocumentRecipientRowDto[];
  recipients: DocumentRecipientRowDto[];
  documentId: number;
  direction: DocumentFlowDirection;
  canViewHistory?: boolean;
};

type ParticipantRowProps = {
  row: DocumentRecipientRowDto;
  documentId: number;
  direction: DocumentFlowDirection;
  canViewHistory: boolean;
};

function ParticipantRow({ row, documentId, direction, canViewHistory }: ParticipantRowProps) {
  const router = useRouter();
  const userId = row.user?.id;
  const user = row.user;

  return (
    <li className="border-border flex flex-col gap-2 rounded-xl border p-3">
      <div className="flex flex-wrap items-center gap-2">
        {user ? (
          <ParticipantUserChip status={row.status} statusLabel={row.statusLabel} user={user} />
        ) : (
          <span className="text-foreground text-sm font-medium">{fmt(null)}</span>
        )}
      </div>
      {canViewHistory && userId ? (
        <Button
          className="w-fit"
          size="sm"
          variant="outline"
          onPress={() => router.push(buildDocumentHistoryUrl(direction, documentId, userId))}
        >
          Посмотреть историю
        </Button>
      ) : null}
    </li>
  );
}

export function DocumentParticipantsSection({
  executors,
  recipients,
  documentId,
  direction,
  canViewHistory = true,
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
            <ul className="flex flex-col gap-2">
              {executorUsers.map((row) => (
                <ParticipantRow
                  key={row.recipientId}
                  canViewHistory={canViewHistory}
                  direction={direction}
                  documentId={documentId}
                  row={row}
                />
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
              {recipients.map((row) => (
                <ParticipantRow
                  key={row.recipientId}
                  canViewHistory={canViewHistory}
                  direction={direction}
                  documentId={documentId}
                  row={row}
                />
              ))}
            </ul>
          )}
        </div>
      </Widget.Content>
    </Widget>
  );
}
