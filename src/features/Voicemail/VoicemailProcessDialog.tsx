'use client';

import { Button, Label, Modal, TextArea, TextField } from '@heroui/react';
import { useEffect, useState } from 'react';

import { cn, formatDateTimeHumanized } from '@/lib/utils';
import type { VoicemailPatchPayload, VoicemailRow, VoicemailStatus } from '@/types/features/voicemail';

import { VOICEMAIL_STATUS_CHOICES } from './constants';
import {
  formatVoicemailCaller,
  formatVoicemailDuration,
  formatVoicemailId,
  getVoicemailStatusColor,
} from './utils';
import { VoicemailStatusChip } from './VoicemailStatusChip';

const ACTIVE_STATUS_BUTTON_CLASS = {
  accent: 'bg-accent text-white hover:bg-accent/90',
  warning: 'bg-warning text-white hover:bg-warning/90',
  success: 'bg-success text-white hover:bg-success/90',
  danger: 'bg-danger text-white hover:bg-danger/90',
  default: 'bg-foreground text-white hover:bg-foreground/90',
} as const;

type VoicemailProcessDialogProps = {
  row: VoicemailRow | null;
  isOpen: boolean;
  saving: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (payload: VoicemailPatchPayload) => Promise<void>;
};

export function VoicemailProcessDialog({
  row,
  isOpen,
  saving,
  onOpenChange,
  onSave,
}: VoicemailProcessDialogProps) {
  const [status, setStatus] = useState<VoicemailStatus>('new');
  const [adminComment, setAdminComment] = useState('');

  useEffect(() => {
    if (!row) return;
    setStatus(row.status);
    setAdminComment(row.adminComment ?? '');
  }, [row]);

  if (!row) return null;

  const trimmedComment = adminComment.trim();
  const previousComment = row.adminComment?.trim() ?? '';
  const statusChanged = status !== row.status;
  const commentChanged = trimmedComment !== previousComment;
  const canSave = statusChanged || commentChanged;

  const handleSave = () => {
    if (!canSave) return;
    const payload: VoicemailPatchPayload = {};
    if (statusChanged) payload.status = status;
    if (commentChanged) payload.adminComment = trimmedComment;
    void onSave(payload);
  };

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container>
        <Modal.Dialog className="max-w-lg">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>
              Обращение {formatVoicemailId(row.id)}
            </Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <VoicemailStatusChip status={row.status} />
              <span className="text-muted text-sm">
                {formatVoicemailCaller(row.callerNumber, row.callerName)}
              </span>
            </div>
            <p className="text-muted text-sm">
              {row.mailboxName} ({row.mailbox})
              {' · '}
              {formatDateTimeHumanized(row.receivedAt)}
              {' · '}
              {formatVoicemailDuration(row.durationSec)}
            </p>
            {!row.hasAudio && row.audioError ? (
              <p className="text-danger text-sm" role="alert">
                Записи нет: {row.audioError}
              </p>
            ) : null}
            {row.updatedBy || row.updatedAt ? (
              <p className="text-muted text-xs">
                Менял {row.updatedBy?.name ?? '—'}
                {row.updatedAt ? ` · ${formatDateTimeHumanized(row.updatedAt)}` : ''}
              </p>
            ) : null}

            <div className="flex flex-col gap-2">
              <Label>Статус</Label>
              <div className="flex flex-wrap gap-2">
                {VOICEMAIL_STATUS_CHOICES.map((choice) => {
                  const isActive = status === choice.value;
                  const color = getVoicemailStatusColor(choice.value);
                  return (
                    <Button
                      key={choice.value}
                      size="sm"
                      variant={isActive ? 'primary' : 'tertiary'}
                      className={cn(isActive && ACTIVE_STATUS_BUTTON_CLASS[color])}
                      isDisabled={saving}
                      onPress={() => setStatus(choice.value)}
                    >
                      {choice.label}
                    </Button>
                  );
                })}
              </div>
            </div>

            <TextField className="w-full">
              <Label>Комментарий администратора</Label>
              <TextArea
                rows={4}
                value={adminComment}
                onChange={(event) => setAdminComment(event.target.value)}
                placeholder="Что сделали по обращению"
              />
            </TextField>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="tertiary" isDisabled={saving} onPress={() => onOpenChange(false)}>
              Отмена
            </Button>
            <Button
              variant="primary"
              isPending={saving}
              isDisabled={!canSave}
              onPress={handleSave}
            >
              Сохранить
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
