'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useState } from 'react';

import type {
  DocumentFlowDirection,
  DocumentRecipientRowDto,
  DocumentUserBriefDto,
} from '@/types/features/documentsFlow';

import { DocumentStatusChip } from './DocumentStatusChip';
import { ParticipantProfileModal } from './ParticipantProfileModal';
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
  onShowProfile: (user: DocumentUserBriefDto) => void;
};

function ParticipantRow({
  row,
  documentId,
  direction,
  canViewHistory,
  onShowProfile,
}: ParticipantRowProps) {
  const router = useRouter();
  const userId = row.user?.id;
  const user = row.user;

  return (
    <li className="border-border flex flex-col gap-1.5 rounded-xl border p-2.5">
      <div className="flex items-center justify-between gap-2">
        {user ? (
          <button
            aria-label={`Профиль: ${user.fullName}`}
            className="hover:bg-default/30 focus-visible:outline-accent -m-1 min-w-0 flex-1 cursor-pointer truncate rounded-lg p-1 text-left text-sm outline-none focus-visible:outline-2"
            title={`${user.fullName} — открыть профиль`}
            type="button"
            onClick={() => onShowProfile(user)}
          >
            <span className="text-foreground">{user.fullName}</span>
            {user.profession ? <span className="text-muted"> — {user.profession}</span> : null}
          </button>
        ) : (
          <span className="text-foreground text-sm font-medium">{fmt(null)}</span>
        )}
        <span className="shrink-0">
          <DocumentStatusChip status={row.status} statusLabel={row.statusLabel} />
        </span>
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

  const [profileUser, setProfileUser] = useState<DocumentUserBriefDto | null>(null);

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
                  onShowProfile={setProfileUser}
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
                  onShowProfile={setProfileUser}
                />
              ))}
            </ul>
          )}
        </div>

        <ParticipantProfileModal user={profileUser} onClose={() => setProfileUser(null)} />
      </Widget.Content>
    </Widget>
  );
}
