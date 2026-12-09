'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@heroui/react';
import { Widget } from '@heroui-pro/react';

import { useConfirm } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  fetchIncomingDocument,
  fetchOutgoingDocument,
  leaveDocumentExecutor,
} from '@/redux/documentsFlow/documentsFlowThunk';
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
  canEdit?: boolean;
  canLeave?: boolean;
  createdById?: number | null;
  onClosed?: () => void;
};

type ParticipantRowProps = {
  row: DocumentRecipientRowDto;
  documentId: number;
  direction: DocumentFlowDirection;
  canViewHistory: boolean;
  canLeaveSelf: boolean;
  leaving: boolean;
  onLeave: () => void;
};

function ParticipantRow({
  row,
  documentId,
  direction,
  canViewHistory,
  canLeaveSelf,
  leaving,
  onLeave,
}: ParticipantRowProps) {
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
      {(canViewHistory && userId) || canLeaveSelf ? (
        <div className="flex flex-wrap gap-2">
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
          {canLeaveSelf ? (
            <Button
              className="w-fit"
              isDisabled={leaving}
              size="sm"
              variant="danger"
              onPress={onLeave}
            >
              Удалить себя
            </Button>
          ) : null}
        </div>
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
  canEdit = false,
  canLeave = false,
  createdById = null,
  onClosed,
}: DocumentParticipantsSectionProps) {
  const dispatch = useAppDispatch();
  const confirmDialog = useConfirm();
  const currentUserId = useAppSelector((state) => state.auth.user?.id ?? null);
  const [leaving, setLeaving] = useState(false);
  const executorUsers = executors.filter((row) => row.user);

  const handleLeave = async () => {
    const ok = await confirmDialog({
      title: 'Удалить себя из исполнителей?',
      message:
        'Вы перестанете быть исполнителем. Если вы не получатель, документ пропадёт из входящих.',
      confirmLabel: 'Удалить себя',
      danger: true,
    });
    if (!ok) return;

    setLeaving(true);
    try {
      await dispatch(leaveDocumentExecutor(documentId));
      toast.success('Вы удалены из исполнителей');
      const stays =
        canEdit ||
        createdById === currentUserId ||
        recipients.some((row) => row.user?.id === currentUserId);
      if (stays) {
        if (direction === 'incoming') {
          await dispatch(fetchIncomingDocument(documentId));
        } else {
          await dispatch(fetchOutgoingDocument(documentId));
        }
      } else {
        onClosed?.();
      }
    } catch {
      // apiFetch уже показал причину
    } finally {
      setLeaving(false);
    }
  };

  return (
    <Widget className="w-full">
      <Widget.Header>
        <Widget.Title>Участники документа</Widget.Title>
      </Widget.Header>
      <Widget.Content className="flex flex-col gap-4 !overflow-visible">
        <div className="flex flex-col gap-2">
          <h3 className="text-foreground text-sm font-semibold">Пользователи получатели</h3>
          {recipients.length === 0 ? (
            <p className="text-muted text-sm">Получатели не назначены</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {recipients.map((row) => (
                <ParticipantRow
                  key={row.recipientId}
                  canLeaveSelf={false}
                  canViewHistory={canViewHistory}
                  direction={direction}
                  documentId={documentId}
                  leaving={false}
                  row={row}
                  onLeave={() => undefined}
                />
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="text-foreground text-sm font-semibold">Пользователи исполнители</h3>
          {executorUsers.length === 0 ? (
            <p className="text-muted text-sm">Исполнители не назначены</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {executorUsers.map((row) => (
                <ParticipantRow
                  key={row.recipientId}
                  canLeaveSelf={
                    canLeave && row.role === 'executor' && row.user?.id === currentUserId
                  }
                  canViewHistory={canViewHistory}
                  direction={direction}
                  documentId={documentId}
                  leaving={leaving}
                  row={row}
                  onLeave={() => void handleLeave()}
                />
              ))}
            </ul>
          )}
        </div>
      </Widget.Content>
    </Widget>
  );
}
