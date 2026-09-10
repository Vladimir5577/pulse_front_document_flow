'use client';

import { Modal } from '@heroui/react';
import { useEffect } from 'react';

import { formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchVoicemailPlayedByUsers } from '@/redux/voicemail/voicemailThunk';

type VoicemailListenersDialogProps = {
  isOpen: boolean;
  messageId: number;
  onOpenChange: (open: boolean) => void;
};

export function VoicemailListenersDialog({
  isOpen,
  messageId,
  onOpenChange,
}: VoicemailListenersDialogProps) {
  const dispatch = useAppDispatch();
  const playedByUsers = useAppSelector((state) => state.voicemail.playedByUsers);
  const loading = useAppSelector((state) => state.voicemail.playsLoading);
  const error = useAppSelector((state) => state.voicemail.playsError);

  useEffect(() => {
    if (!isOpen) return;
    void dispatch(fetchVoicemailPlayedByUsers(messageId));
  }, [dispatch, isOpen, messageId]);

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container>
        <Modal.Dialog className="max-w-md">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Кто слушал</Modal.Heading>
          </Modal.Header>
          <Modal.Body className="max-h-[60vh] overflow-y-auto">
            {loading ? (
              <p className="text-muted text-sm">Загрузка…</p>
            ) : error ? (
              <p className="text-danger text-sm" role="alert">
                {error}
              </p>
            ) : playedByUsers.length === 0 ? (
              <p className="text-muted text-sm">Пока никто не слушал</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {playedByUsers.map((play, index) => (
                  <li
                    key={`${play.user.id}-${play.playedAt}-${index}`}
                    className="flex items-baseline justify-between gap-3 text-sm"
                  >
                    <span className="min-w-0 truncate">{play.user.name || '—'}</span>
                    <span className="text-muted shrink-0 tabular-nums">
                      {formatDateTimeHumanized(play.playedAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
