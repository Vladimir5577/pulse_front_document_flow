'use client';

import { Modal, Spinner } from '@heroui/react';
import { useEffect } from 'react';
import { AvatarWithNameLetters } from '@/components/AvatarWithNameLetters';
import { formatDayMonthTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { resetCardCommentReaders } from '@/redux/taskView/slices';
import { fetchBoardCardCommentReaders } from '@/redux/taskView/thunks/comments';
import type { CommentReaderUser } from '@/types/features/taskView';

function readerName(user: CommentReaderUser | null): string {
  if (!user) return 'Пользователь';
  const name = [user.lastname, user.firstname, user.patronymic]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' ');
  return name || user.login?.trim() || `#${user.id}`;
}

function readerAvatarUrl(
  user: CommentReaderUser | null,
  members: { userId: number | null; avatarUrl: string | null }[],
  currentUser: { id: number; avatarUrl: string | null } | null,
): string | null {
  if (!user) return null;
  if (user.avatarUrl) return user.avatarUrl;
  const memberUrl = members.find((member) => member.userId === user.id)?.avatarUrl;
  if (memberUrl) return memberUrl;
  if (currentUser?.id === user.id) return currentUser.avatarUrl;
  return null;
}

interface CommentReadersDialogProps {
  cardId: number;
  commentId: number;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CommentReadersDialog({
  cardId,
  commentId,
  isOpen,
  onOpenChange,
}: CommentReadersDialogProps) {
  const dispatch = useAppDispatch();
  const members = useAppSelector((state) => state.taskView.context.members);
  const currentUser = useAppSelector((state) => state.auth.user);
  const { commentId: loadedCommentId, items, loading, error } = useAppSelector(
    (state) => state.taskView.card.commentReaders,
  );
  const readers = loadedCommentId === commentId ? items : [];
  const isLoading = loadedCommentId === commentId ? loading : isOpen;
  const loadError = loadedCommentId === commentId ? error : null;

  useEffect(() => {
    if (!isOpen) {
      dispatch(resetCardCommentReaders());
      return;
    }

    void dispatch(fetchBoardCardCommentReaders(cardId, commentId));

    return () => {
      dispatch(resetCardCommentReaders());
    };
  }, [cardId, commentId, dispatch, isOpen]);

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="center">
        <Modal.Dialog className="max-w-sm">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Кто просмотрел</Modal.Heading>
          </Modal.Header>
          <Modal.Body className="app-scrollbar flex max-h-80 flex-col gap-4 overflow-y-auto">
            {loadError ? <p className="text-danger text-sm">{loadError}</p> : null}
            {!loadError && isLoading ? (
              <div className="flex justify-center py-6">
                <Spinner color="accent" size="sm" />
              </div>
            ) : null}
            {!loadError && !isLoading && readers.length === 0 ? (
              <p className="text-muted text-sm">Пока никто не просмотрел</p>
            ) : null}
            {!loadError && !isLoading && readers.length > 0 ? (
              <ul className="flex flex-col gap-2">
                {readers.map((reader) => {
                  const name = readerName(reader.user);
                  return (
                    <li key={reader.user?.id ?? reader.readAt} className="flex items-center gap-2">
                      <AvatarWithNameLetters
                        name={name}
                        avatarUrl={readerAvatarUrl(reader.user, members, currentUser)}
                        className="size-8 shrink-0 ring-0"
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-foreground">{name}</p>
                        <p className="text-muted text-xs">
                          {formatDayMonthTimeHumanized(reader.readAt)}
                          {reader.readBeforeEdit ? (
                            <span className="ms-1 italic">изменён после просмотра</span>
                          ) : null}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
