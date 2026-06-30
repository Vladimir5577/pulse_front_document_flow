'use client';

import { ArrowUp, Paperclip } from '@gravity-ui/icons';
import { Button, Label, Spinner, TextArea, TextField } from '@heroui/react';
import { useIsMobile } from '@heroui/use-is-mobile';
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import {
  getOversizedAttachmentFiles,
  MAX_ATTACHMENT_FILE_SIZE_BYTES,
} from '@/components/Attachments/utils';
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
import { AttachmentBubble } from './AttachmentBubble';
import { CommentBubble } from './CommentBubble';
import { buildChatTimeline } from '../../../../../utils/commentsUtils';

const COMMENT_POLL_INTERVAL_MS = 3 * 60 * 1000;

function preventInputBlur(e: React.MouseEvent) {
  e.preventDefault();
}

/** Скриншоты из буфера обмена приходят как безымянный image.png — даём осмысленное имя. */
function withReadableName(file: File): File {
  if (file.name && file.name !== 'image.png') return file;
  const ext = file.type.split('/')[1] ?? 'png';
  return new File([file], `screenshot-${Date.now()}.${ext}`, { type: file.type });
}

interface EditChatProps {
  card: BoardCardDetail;
  cardId: number;
  scrollContainerRef: RefObject<HTMLDivElement | null>;
}

export function EditChat({ card, cardId, scrollContainerRef }: EditChatProps) {
  const dispatch = useAppDispatch();
  const currentUser = useAppSelector((state) => state.auth.user);
  const isMobile = useIsMobile();

  const [message, setMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [pendingComment, setPendingComment] = useState<BoardCardComment | null>(null);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const inputContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingFocusRef = useRef(false);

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

  const focusInput = useCallback(() => {
    if (isMobile) return;

    requestAnimationFrame(() => {
      const input = inputRef.current;
      if (!input || input.disabled) return;
      input.focus();
      const len = input.value.length;
      input.setSelectionRange(len, len);
    });
  }, [isMobile]);

  useEffect(() => {
    focusInput();
  }, [cardId, focusInput]);

  useEffect(() => {
    if (!isSending && !isUploading && pendingFocusRef.current) {
      pendingFocusRef.current = false;
      focusInput();
    }
  }, [focusInput, isSending, isUploading]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      void dispatch(fetchBoardCardComments(cardId));
    }, COMMENT_POLL_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [cardId, dispatch]);

  const handleSend = useCallback(async () => {
    const body = message.trim();
    if (!body || isSending) return;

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

    try {
      await dispatch(createBoardCardComment(cardId, body));
      setPendingComment(null);
    } catch {
      setPendingComment(null);
      setMessage(body);
    } finally {
      pendingFocusRef.current = true;
      setIsSending(false);
    }
  }, [cardId, currentUser, dispatch, isSending, message]);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      const container = inputContainerRef.current;
      if (!container || container.contains(event.target as Node)) return;
      if (isSending || isUploading) return;

      if (message.trim()) {
        void handleSend();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
    };
  }, [handleSend, isSending, isUploading, message]);

  const uploadFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;

      const oversized = getOversizedAttachmentFiles(files);
      if (oversized.length > 0) {
        const maxMb = MAX_ATTACHMENT_FILE_SIZE_BYTES / (1024 * 1024);
        toast.error('Файл слишком большой', {
          description: `«${oversized[0].name}» больше ${maxMb} МБ. Загрузка отменена.`,
        });
        return;
      }

      setIsUploading(true);
      try {
        for (const file of files) {
          await dispatch(uploadBoardCardAttachment(cardId, file, 'chat'));
        }
        scrollToBottom();
      } finally {
        pendingFocusRef.current = true;
        setIsUploading(false);
      }
    },
    [cardId, dispatch, scrollToBottom],
  );

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) void uploadFiles([file]);
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (isSending || isUploading) return;

    const items = event.clipboardData?.items;
    if (!items) return;

    const images: File[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) images.push(withReadableName(file));
      }
    }

    // Картинок нет — это обычная вставка текста, не мешаем стандартному поведению.
    if (images.length === 0) return;

    event.preventDefault();
    void uploadFiles(images);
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
                <CommentBubble
                  key={`comment-${comment.id}`}
                  canEdit={comment.id > 0}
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
              <AttachmentBubble
                key={`attachment-${attachment.id}`}
                attachment={attachment}
                authorName={authorName}
                canEdit
                cardId={cardId}
                isOwn={currentUser?.id === attachment.authorId}
                onDelete={handleDeleteAttachment}
              />
            );
          })
        )}
      </div>

      <div className="">
        <div ref={inputContainerRef} className="flex shrink-0 items-end gap-2 p-1">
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
              className="min-h-[88px] w-full border-1 border-gray-300 rounded-lg"
              disabled={isSending || isUploading}
              placeholder="Написать комментарий..."
              rows={4}
              value={message}
              variant="secondary"
              onChange={(e) => setMessage(e.target.value)}
              onPaste={handlePaste}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend();
                }
              }}
            />
          </TextField>
          <div className="flex shrink-0 flex-col gap-1">
            <span className="inline-flex" title="Прикрепить файл">
              <Button
                isIconOnly
                aria-label="Прикрепить файл"
                isDisabled={isSending || isUploading}
                variant="outline"
                onMouseDown={preventInputBlur}
                onPress={() => fileInputRef.current?.click()}
              >
                {isUploading ? <Spinner color="current" size="sm" /> : <Paperclip className="size-4" />}
              </Button>
            </span>
            <span className="inline-flex" title="Отправить комментарий">
              <Button
                isIconOnly
                aria-label="Отправить комментарий"
                isDisabled={isSending || isUploading || message.trim().length === 0}
                variant="primary"
                onMouseDown={preventInputBlur}
                onPress={() => void handleSend()}
              >
                {isSending ? <Spinner color="current" size="sm" /> : <ArrowUp className="size-4" />}
              </Button>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}