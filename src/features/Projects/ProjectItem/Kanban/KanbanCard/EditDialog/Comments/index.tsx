'use client';

import { ArrowUp, Paperclip } from '@gravity-ui/icons';
import { Button, Label, Spinner, TextArea, TextField } from '@heroui/react';
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  deleteBoardCardAttachment,
  uploadBoardCardAttachment,
} from '@/redux/projects/projectsThunkAttachments';
import {
  createBoardCardComment,
  deleteBoardCardComment,
  fetchBoardCardComments,
  updateBoardCardComment,
} from '@/redux/projects/projectsThunkComments';
import type { BoardCardComment, BoardCardDetail } from '@/types/features/projects';
import { ChatAttachmentBubble } from './ChatAttachmentBubble';
import { ChatCommentBubble } from './ChatCommentBubble';
import { buildChatTimeline, canEditKanbanCard } from './chatUtils';

const COMMENT_POLL_INTERVAL_MS = 180_000;

interface EditChatProps {
  card: BoardCardDetail;
  cardId: number;
  scrollContainerRef: RefObject<HTMLDivElement | null>;
}

export function EditChat({ card, cardId, scrollContainerRef }: EditChatProps) {
  const dispatch = useAppDispatch();
  const currentUser = useAppSelector((state) => state.auth.user);
  const project = useAppSelector((state) => state.projects.view.data);

  const [message, setMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [pendingComment, setPendingComment] = useState<BoardCardComment | null>(null);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const canEdit = canEditKanbanCard(
    project?.memberRole,
    project?.isOwner ?? false,
    project?.isProjectAdmin ?? false,
  );

  const timeline = useMemo(() => {
    const comments = card.comments ?? [];
    const attachments = card.attachments ?? [];
    const merged = buildChatTimeline(comments, attachments);
    if (!pendingComment) return merged;

    // Между await dispatch и setPendingComment(null) Redux уже содержит комментарий с сервера.
    const alreadySaved = comments.some(
      (comment) =>
        comment.id > 0 &&
        comment.body === pendingComment.body &&
        comment.authorId === pendingComment.authorId,
    );
    if (alreadySaved) return merged;

    return [
      ...merged,
      { type: 'comment' as const, data: pendingComment, time: pendingComment.createdAt ?? '' },
    ];
  }, [card.attachments, card.comments, pendingComment]);


  // Scroll to bottom after new comments added
  const lastTimelineKey = useMemo(() => {
    const last = timeline.at(-1);
    if (!last) return null;
    return last.type === 'comment' ? `comment-${last.data.id}` : `attachment-${last.data.id}`;
  }, [timeline]);

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      const container = scrollContainerRef.current;
      if (!container) return;
      container.scrollTop = container.scrollHeight;
    });
  }, [scrollContainerRef]);

  useEffect(() => {
    scrollToBottom();
  }, [cardId, lastTimelineKey, scrollToBottom]);

  useEffect(() => {
    if (!cardId) return undefined;

    const timer = window.setInterval(() => {
      void dispatch(fetchBoardCardComments(cardId));
    }, COMMENT_POLL_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [cardId, dispatch]);

  const focusInput = useCallback(() => {
    requestAnimationFrame(() => {
      const input = inputRef.current;
      if (!input || input.disabled) return;
      input.focus();
      const len = input.value.length;
      input.setSelectionRange(len, len);
    });
  }, []);

  useEffect(() => {
    focusInput();
  }, [cardId, focusInput]);

  const handleSend = async () => {
    const body = message.trim();
    if (!body || !canEdit || isSending) return;

    const authorName =
      currentUser != null
        ? [currentUser.lastname, currentUser.firstname].filter(Boolean).join(' ').trim() ||
        currentUser.login
        : 'Вы';

    const tempComment: BoardCardComment = {
      id: -Date.now(),
      body,
      authorName,
      authorId: currentUser?.id ?? 0,
      createdAt: new Date().toISOString(),
      updatedAt: null,
    };

    setMessage('');
    setPendingComment(tempComment);
    setIsSending(true);
    focusInput();

    try {
      await dispatch(createBoardCardComment(cardId, body));
      setPendingComment(null);
    } catch {
      setPendingComment(null);
      setMessage(body);
      toast.error('Не удалось отправить сообщение');
    } finally {
      setIsSending(false);
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !canEdit) return;

    setIsUploading(true);
    try {
      await dispatch(uploadBoardCardAttachment(cardId, file, 'chat'));
      scrollToBottom();
    } catch {
      toast.error('Не удалось прикрепить файл');
    } finally {
      setIsUploading(false);
    }
  };

  const handleUpdateComment = async (commentId: number, body: string) => {
    await dispatch(updateBoardCardComment(cardId, commentId, body));
  };

  const handleDeleteComment = async (commentId: number) => {
    await dispatch(deleteBoardCardComment(cardId, commentId));
  };

  const handleDeleteAttachment = async (attachmentId: number) => {
    await dispatch(deleteBoardCardAttachment(cardId, attachmentId));
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="border-separator flex flex-col gap-3 rounded-lg pt-1">
        {timeline.length === 0 ? (
          <div className="text-muted text-sm">Нет комментариев</div>
        ) : (
          timeline.map((item) => {
            if (item.type === 'comment') {
              const comment = item.data;
              return (
                <ChatCommentBubble
                  key={`comment-${comment.id}`}
                  canEdit={canEdit && comment.id > 0}
                  comment={comment}
                  isOwn={currentUser?.id === comment.authorId}
                  onDelete={handleDeleteComment}
                  onUpdate={handleUpdateComment}
                />
              );
            }

            const attachment = item.data;
            const authorName = attachment.authorName ?? 'Пользователь';

            return (
              <ChatAttachmentBubble
                key={`attachment-${attachment.id}`}
                attachment={attachment}
                authorName={authorName}
                canEdit={canEdit}
                cardId={cardId}
                isOwn={currentUser?.id === attachment.authorId}
                onDelete={handleDeleteAttachment}
              />
            );
          })
        )}
      </div>

      <div className="">
        {canEdit ? (
          <div className="flex shrink-0 items-end gap-2 p-1">
            <input
              ref={fileInputRef}
              accept="*/*"
              className="hidden"
              type="file"
              onChange={(event) => void handleFileChange(event)}
            />
            <TextField className="min-w-0 flex-1" name="task-chat-input">
              <Label className="sr-only">Сообщение в чате</Label>
              <TextArea
                ref={inputRef}
                className="min-h-[88px] w-full bg-white"
                disabled={isSending || isUploading}
                placeholder="Написать комментарий..."
                rows={4}
                value={message}
                variant="secondary"
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
              />
            </TextField>
            <div className="flex shrink-0 flex-col gap-1">
              <Button
                isIconOnly
                aria-label="Прикрепить файл"
                isDisabled={isSending || isUploading}
                variant="outline"
                onPress={() => fileInputRef.current?.click()}
              >
                {isUploading ? <Spinner color="current" size="sm" /> : <Paperclip className="size-4" />}
              </Button>
              <Button
                isIconOnly
                aria-label="Отправить"
                isDisabled={isSending || isUploading || message.trim().length === 0}
                variant="primary"
                onPress={() => void handleSend()}
              >
                {isSending ? <Spinner color="current" size="sm" /> : <ArrowUp className="size-4" />}
              </Button>
            </div>
          </div>
        ) : (
          <p className="text-muted text-center text-sm">Недостаточно прав для отправки комментариев</p>
        )}
      </div>
    </div>
  );
}
