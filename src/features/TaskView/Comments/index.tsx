'use client';

import { ArrowUp, Paperclip } from '@gravity-ui/icons';
import { Button, Label, Spinner, TextArea, TextField } from '@heroui/react';
import { useIsMobile } from '@/hooks/useIsMobile';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import {
  AttachmentAddZone,
  AttachmentDropzoneOverlay,
  getOversizedAttachmentFiles,
  MAX_ATTACHMENT_FILE_SIZE_BYTES,
  useAttachmentDropzone,
} from '@/components/Attachments';
import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { uploadBoardCardAttachments } from '@/redux/taskView/thunks/attachments';
import {
  createBoardCardComment,
  fetchBoardCardComments,
  markBoardCardCommentsRead,
} from '@/redux/taskView/thunks/comments';
import type { BoardCardComment, BoardCardDetail } from '@/types/features/projects';
import { wrapBareUrls } from '@/components/WikiText';
import {
  firstUnreadCommentId,
  maxVisibleCommentId,
  scrollCommentIntoView,
} from '@/features/Projects/utils/commentsUtils';
import { CommentsTimeline } from './CommentsTimeline';

const COMMENT_POLL_INTERVAL_MS = 60 * 1000;
const READ_SCROLL_DEBOUNCE_MS = 1000;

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
  const openMarkRef = useRef<{ cardId: number; mark: number; scrolled: boolean } | null>(null);
  const seenCommentIdRef = useRef(0);
  const atBottomRef = useRef(true);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const inputContainerRef = useRef<HTMLDivElement>(null);
  const pendingFocusRef = useRef(false);

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const container = scrollContainerRef.current;
        if (!container) return;
        container.scrollTop = container.scrollHeight;
      });
    });
  }, [scrollContainerRef]);

  useEffect(() => {
    if (openMarkRef.current?.cardId !== cardId) {
      openMarkRef.current = { cardId, mark: card.lastReadCommentId ?? 0, scrolled: false };
      seenCommentIdRef.current = 0;
      atBottomRef.current = true;
    }
    if (openMarkRef.current.scrolled) return;

    const comments = card.comments ?? [];
    const mark = openMarkRef.current.mark;

    let innerId = 0;
    const outerId = window.requestAnimationFrame(() => {
      innerId = window.requestAnimationFrame(() => {
        const container = scrollContainerRef.current;
        if (!container) return;
        const unreadId = firstUnreadCommentId(comments, mark);
        if (unreadId == null || !scrollCommentIntoView(container, unreadId)) {
          if (unreadId == null) container.scrollTop = container.scrollHeight;
        }
        if (openMarkRef.current?.cardId === cardId) {
          openMarkRef.current.scrolled = true;
          seenCommentIdRef.current = comments.reduce((max, comment) => Math.max(max, comment.id), 0);
        }
      });
    });

    return () => {
      window.cancelAnimationFrame(outerId);
      window.cancelAnimationFrame(innerId);
    };
  }, [card.comments, card.lastReadCommentId, cardId, scrollContainerRef]);

  useEffect(() => {
    if (card.parentId != null) return;

    const container = scrollContainerRef.current;
    if (!container) return;

    const flush = () => {
      const max = maxVisibleCommentId(container);
      if (max > 0) void dispatch(markBoardCardCommentsRead(cardId, max));
    };

    let timer: number | null = null;
    const onScroll = () => {
      atBottomRef.current = container.scrollHeight - container.scrollTop - container.clientHeight < 40;
      if (timer != null) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = null;
        flush();
      }, READ_SCROLL_DEBOUNCE_MS);
    };

    container.addEventListener('scroll', onScroll, { passive: true });
    let measureId = 0;
    const idleId = window.requestAnimationFrame(() => {
      measureId = window.requestAnimationFrame(flush);
    });

    return () => {
      container.removeEventListener('scroll', onScroll);
      window.cancelAnimationFrame(idleId);
      window.cancelAnimationFrame(measureId);
      if (timer != null) window.clearTimeout(timer);
      flush();
    };
  }, [card.comments, card.parentId, cardId, dispatch, scrollContainerRef]);

  useEffect(() => {
    if (!pendingComment) return;
    scrollToBottom();
  }, [pendingComment, scrollToBottom]);

  useEffect(() => {
    const mark = openMarkRef.current;
    if (!mark?.scrolled || mark.cardId !== cardId) return;
    const lastId = (card.comments ?? []).reduce((max, comment) => Math.max(max, comment.id), 0);
    if (lastId <= seenCommentIdRef.current) return;
    seenCommentIdRef.current = lastId;
    if (atBottomRef.current) scrollToBottom();
  }, [card.comments, cardId, scrollToBottom]);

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
    const body = wrapBareUrls(message.trim());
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

  const handleAttachmentAdd = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;

      const oversized = getOversizedAttachmentFiles(files);
      if (oversized.length > 0) {
        const names = oversized.map((file) => `«${file.name}»`).join(', ');
        const maxMb = MAX_ATTACHMENT_FILE_SIZE_BYTES / (1024 * 1024);
        toast.error('Файл слишком большой', {
          description:
            oversized.length === 1
              ? `${names} больше ${maxMb} МБ. Загрузка отменена.`
              : `${names} больше ${maxMb} МБ. Загрузка всех файлов отменена.`,
        });
        return;
      }

      setIsUploading(true);
      try {
        await dispatch(uploadBoardCardAttachments(cardId, files, 'chat'));
        scrollToBottom();
      } finally {
        pendingFocusRef.current = true;
        setIsUploading(false);
      }
    },
    [cardId, dispatch, scrollToBottom],
  );

  const dropzoneRect = useAttachmentDropzone(
    'kanban-card-edit',
    handleAttachmentAdd,
    isSending || isUploading,
  );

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

    if (images.length === 0) return;

    event.preventDefault();
    void handleAttachmentAdd(images);
  };

  return (
    <div className="flex flex-col gap-3">
      <AttachmentDropzoneOverlay dropzoneRect={dropzoneRect} />
      <CommentsTimeline
        card={card}
        cardId={cardId}
        currentUserId={currentUser?.id}
        pendingComment={pendingComment}
      />

      <div className="">
        <div ref={inputContainerRef} className="flex shrink-0 items-end gap-2 p-1">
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
                if (e.key === 'Enter' && e.ctrlKey) {
                  e.preventDefault();
                  const el = e.currentTarget;
                  el.setRangeText('\n', el.selectionStart, el.selectionEnd, 'end');
                  setMessage(el.value);
                  return;
                }
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend();
                }
              }}
            />
          </TextField>
          <div className="flex shrink-0 flex-col gap-1">
            <AttachmentAddZone
              disabled={isSending || isUploading}
              isUploading={isUploading}
              variant="trigger"
              onAttachmentAdd={handleAttachmentAdd}
            >
              <Button
                isIconOnly
                aria-label="Прикрепить файл"
                isDisabled={isSending || isUploading}
                variant="outline"
                onMouseDown={preventInputBlur}
              >
                {isUploading ? <Spinner color="current" size="sm" /> : <Paperclip className="size-4" />}
              </Button>
            </AttachmentAddZone>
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