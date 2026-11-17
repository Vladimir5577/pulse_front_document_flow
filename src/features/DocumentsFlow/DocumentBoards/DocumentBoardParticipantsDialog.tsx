'use client';

import { PersonPlus, Xmark } from '@gravity-ui/icons';
import { Button, Chip, Input, Label, Modal, Spinner, TextField } from '@heroui/react';
import { useEffect, useMemo, useState } from 'react';

import { AvatarWithNameLetters } from '@/components/AvatarWithNameLetters';
import { ButtonIcon } from '@/components/ButtonIcon';
import { toast } from '@/components/Toast';

import { searchDocumentBoardUsers, type DocumentBoardUser } from './boardApi';

type DocumentBoardParticipantsDialogProps = {
  isOpen: boolean;
  me: DocumentBoardUser;
  author: DocumentBoardUser | null;
  participants: DocumentBoardUser[];
  onOpenChange: (open: boolean) => void;
  onParticipantsChange: (next: DocumentBoardUser[]) => Promise<void>;
};

/** Участники схемы: приглашение по поиску сотрудников и исключение из доски. */
export function DocumentBoardParticipantsDialog({
  isOpen,
  me,
  author,
  participants,
  onOpenChange,
  onParticipantsChange,
}: DocumentBoardParticipantsDialogProps) {
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<DocumentBoardUser[]>([]);
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setFound([]);
      setBusyId(null);
    }
  }, [isOpen]);

  useEffect(() => {
    const text = query.trim();
    if (text.length < 2) {
      setFound([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void searchDocumentBoardUsers(text)
        .then((users) => {
          if (!cancelled) setFound(users);
        })
        .catch(() => {
          if (!cancelled) setFound([]);
        });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  const taken = useMemo(
    () => new Set([me.id, ...participants.map((user) => user.id)]),
    [me.id, participants],
  );
  const candidates = useMemo(
    () => found.filter((user) => !taken.has(user.id)),
    [found, taken],
  );

  const handleAdd = async (user: DocumentBoardUser) => {
    setBusyId(user.id);
    try {
      await onParticipantsChange([...participants, user]);
      setQuery('');
      setFound([]);
      toast.success(`${user.fullName} приглашён в схему`);
    } catch {
      // apiFetch уже показал причину
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (user: DocumentBoardUser) => {
    setBusyId(user.id);
    try {
      await onParticipantsChange(participants.filter((item) => item.id !== user.id));
      toast.success(`${user.fullName} убран из схемы`);
    } catch {
      // apiFetch уже показал причину
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="center">
        <Modal.Dialog className="max-w-lg">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Участники схемы</Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-4">
            <p className="text-muted text-xs">
              Приглашённые видят схему и рисуют вместе с вами. Убрать участника можно в любой
              момент — доступ пропадёт сразу.
            </p>

            <section className="flex flex-col gap-2">
              <span className="text-foreground text-sm font-medium">
                В схеме · {participants.length + 1 + (author && author.id !== me.id ? 1 : 0)}
              </span>
              <ul className="flex flex-col gap-1">
                {author && author.id !== me.id ? (
                  <li className="flex items-center gap-2.5 py-0.5">
                    <AvatarWithNameLetters className="size-7" name={author.fullName} />
                    <span className="min-w-0 flex-1 truncate text-sm">{author.fullName}</span>
                    <Chip color="default" size="sm" variant="soft">
                      Автор
                    </Chip>
                  </li>
                ) : null}
                <li className="flex items-center gap-2.5 py-0.5">
                  <AvatarWithNameLetters className="size-7" name={me.fullName} />
                  <span className="min-w-0 flex-1 truncate text-sm">{me.fullName}</span>
                  <Chip color="default" size="sm" variant="soft">
                    Вы
                  </Chip>
                </li>
                {participants.map((user) => (
                  <li key={user.id} className="flex items-center gap-2.5 py-0.5">
                    <AvatarWithNameLetters className="size-7" name={user.fullName} />
                    <span className="min-w-0 flex-1 truncate text-sm">{user.fullName}</span>
                    <ButtonIcon
                      label={`Убрать из схемы: ${user.fullName}`}
                      className="size-7 min-h-7 min-w-7 shrink-0"
                      isDisabled={busyId !== null}
                      size="sm"
                      variant="ghost"
                      onPress={() => void handleRemove(user)}
                    >
                      {busyId === user.id ? (
                        <Spinner color="current" size="sm" />
                      ) : (
                        <Xmark className="size-3.5" />
                      )}
                    </ButtonIcon>
                  </li>
                ))}
              </ul>
              {participants.length === 0 ? (
                <p className="text-muted text-xs">Пока только вы — пригласите коллег ниже.</p>
              ) : null}
            </section>

            <TextField className="w-full" name="board-participant-search">
              <Label>Пригласить сотрудника</Label>
              <Input
                placeholder="Фамилия, имя или логин"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </TextField>

            {query.trim().length >= 2 ? (
              <div className="border-border max-h-56 overflow-y-auto rounded-xl border">
                {candidates.length === 0 ? (
                  <p className="text-muted px-3 py-3 text-sm">Никого не нашли.</p>
                ) : (
                  <ul className="flex flex-col">
                    {candidates.map((user) => (
                      <li key={user.id} className="border-border border-b last:border-b-0">
                        <button
                          className="hover:bg-default/60 flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors disabled:opacity-60"
                          disabled={busyId !== null}
                          type="button"
                          onClick={() => void handleAdd(user)}
                        >
                          <AvatarWithNameLetters className="size-6" name={user.fullName} />
                          <span className="min-w-0 flex-1 truncate text-sm">{user.fullName}</span>
                          {busyId === user.id ? (
                            <Spinner color="accent" size="sm" />
                          ) : (
                            <PersonPlus className="text-accent size-4 shrink-0" />
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onPress={() => onOpenChange(false)}>
              Готово
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
