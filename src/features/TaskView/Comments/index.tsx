'use client';

import { ArrowUp, Paperclip } from '@gravity-ui/icons';
import { Button, Label, Spinner, TextArea, TextField } from '@heroui/react';
import { useIsMobile } from '@/hooks/useIsMobile';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import {
  AttachmentAddZone,
  AttachmentDropzoneOverlay,
  useAttachmentDropzone,
} from '@/components/Attachments';
import { EmojiPicker } from '@/components/EmojiPicker';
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
  acceptCommentFiles,
  firstUnreadCommentId,
  maxVisibleCommentId,
  scrollCommentIntoView,
} from '@/features/Projects/utils/commentsUtils';
import { AUTOSEND_ON_BLUR_STORAGE_KEY } from '@/features/Settings/AutosendOnBlurToggle';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import type { AttachmentFileButton } from '@/components/Attachments/AttachmentFile';
import { CommentsTimeline } from './CommentsTimeline';
import { DraftFileChips } from './DraftFileChips';

const COMMENT_DRAFT_BUTTONS: readonly AttachmentFileButton[] = ['download', 'delete'];

const COMMENT_POLL_INTERVAL_MS = 60 * 1000;
const READ_SCROLL_DEBOUNCE_MS = 1000;

function preventInputBlur(e: React.MouseEvent) {
  e.preventDefault();
}

/** Скриншот из буфера приходит как безымянный image.png — даём имя. Остальные файлы оставляем как есть. */
function withReadableName(file: File): File {
  if (file.name && file.name !== 'image.png') return file;
  const ext = file.type.split('/')[1]?.split('+')[0] || 'bin';
  const prefix = file.type.startsWith('image/') ? 'screenshot' : 'file';
  return new File([file], `${prefix}-${Date.now()}.${ext}`, { type: file.type });
}

interface EditChatProps {
  card: BoardCardDetail;
  cardId: number;
  scrollContainerRef: RefObject<HTMLDivElement | null>;
}

export function EditChat({ card, cardId, scrollContainerRef }: EditChatProps) {
  const dispatch = useAppDispatch();
  const [getAutosendOnBlur] = useLocalStorage<boolean>(AUTOSEND_ON_BLUR_STORAGE_KEY);
  const currentUser = useAppSelector((state) => state.auth.user);
  const isMobile = useIsMobile();
  const isArchived = card.isArchived === true;

  const [message, setMessage] = useState('');
  const [draftFiles, setDraftFiles] = useState<File[]>([]);
  const [isSending, setIsSending] = useState(false);
  const isInputDisabled = isSending || isArchived;
  const [pendingComment, setPendingComment] = useState<BoardCardComment | null>(null);
  const pendingBlobUrlsRef = useRef<string[]>([]);
  const openMarkRef = useRef<{ cardId: number; mark: number; scrolled: boolean } | null>(null);
  const atBottomRef = useRef(true);

  const contentRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const inputContainerRef = useRef<HTMLDivElement>(null);
  const pendingFocusRef = useRef(false);
  // Клик по вложению выключает отправку по клику снаружи до закрытия задачи.
  const outsideSendDisabledRef = useRef(false);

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
    if (pendingComment) return;
    pendingBlobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    pendingBlobUrlsRef.current = [];
  }, [pendingComment]);

  useEffect(() => {
    return () => {
      pendingBlobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  // Лента выросла — новый комментарий, пузырь-черновик сменился настоящим с картинками,
  // comment_updated из комнаты принёс файлы — и пользователь был внизу: держим низ.
  // Следим за высотой контента, а не за id комментариев: рост от файлов приходит
  // позже самого комментария. Плитки фиксированной высоты (100px), поэтому рост
  // случается при рендере, а не при загрузке — одной перемотки хватает.
  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    const observer = new ResizeObserver(() => {
      if (openMarkRef.current?.scrolled && atBottomRef.current) scrollToBottom();
    });
    observer.observe(content);
    return () => observer.disconnect();
  }, [cardId, scrollToBottom]);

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
    if (!isSending && pendingFocusRef.current) {
      pendingFocusRef.current = false;
      focusInput();
    }
  }, [focusInput, isSending]);

  useEffect(() => {
    if (isArchived) return;
    const intervalId = window.setInterval(() => {
      void dispatch(fetchBoardCardComments(cardId));
    }, COMMENT_POLL_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [cardId, dispatch, isArchived]);

  const canSend = message.trim().length > 0 || draftFiles.length > 0;

  /**
   * Отправка: `POST …/comments`, затем файлы черновика по одному с `commentId`.
   * Пузырь висит pending, пока все файлы не легли. Упал файл — комментарий уже есть,
   * остаток не шлём (тост от apiFetch), автор докинет через правку.
   */
  const handleSend = useCallback(async () => {
    const body = wrapBareUrls(message.trim());
    const files = draftFiles;
    if (isInputDisabled || (!body && files.length === 0)) return;

    const authorName =
      currentUser != null
        ? [currentUser.lastname, currentUser.firstname].filter(Boolean).join(' ').trim() ||
        currentUser.login
        : 'Вы';

    pendingBlobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    const blobUrls: string[] = [];
    const tempComment: BoardCardComment = {
      id: -Date.now(),
      body,
      authorName,
      authorId: currentUser?.id ?? 0,
      createdAt: new Date().toISOString(),
      updatedAt: null,
      attachments: files.map((file, index) => {
        const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : null;
        if (previewUrl) blobUrls.push(previewUrl);
        return {
          id: -(index + 1),
          filename: file.name,
          contentType: file.type || null,
          sizeBytes: file.size,
          createdAt: null,
          previewUrl,
        };
      }),
    };
    pendingBlobUrlsRef.current = blobUrls;

    setMessage('');
    setDraftFiles([]);
    setPendingComment(tempComment);
    setIsSending(true);

    try {
      const created = await dispatch(createBoardCardComment(cardId, body));
      if (files.length > 0) {
        setPendingComment({ ...tempComment, id: created.id });
        try {
          await dispatch(uploadBoardCardAttachments(cardId, files, { commentId: created.id, initial: true }));
        } catch {
          // Комментарий создан, часть файлов не долетела — тост уже показан.
        }
      }
      setPendingComment(null);
    } catch {
      setPendingComment(null);
      setMessage(body);
      setDraftFiles(files);
    } finally {
      pendingFocusRef.current = true;
      setIsSending(false);
    }
  }, [cardId, currentUser, dispatch, draftFiles, isInputDisabled, message]);

  useEffect(() => {
    if (isArchived) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest('[data-attachment-tile]')) {
        outsideSendDisabledRef.current = true;
      }
      if (outsideSendDisabledRef.current) return;
      if (getAutosendOnBlur() !== true) return;

      // Пикер смайликов рендерится в портале — клики по нему не должны отправлять черновик.
      if (event.target instanceof Element && event.target.closest('[data-emoji-picker]')) return;

      const container = inputContainerRef.current;
      if (!container || container.contains(event.target as Node)) return;
      if (isSending) return;

      if (canSend) {
        void handleSend();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
    };
  }, [canSend, getAutosendOnBlur, handleSend, isArchived, isSending]);

  const handleAttachmentAdd = useCallback(
    (files: File[]) => {
      if (isInputDisabled || files.length === 0 || !acceptCommentFiles(files, draftFiles.length)) return;
      setDraftFiles((prev) => [...prev, ...files]);
      focusInput();
    },
    [draftFiles.length, focusInput, isInputDisabled],
  );

  const dropzoneRect = useAttachmentDropzone('kanban-card-edit', handleAttachmentAdd, isInputDisabled);

  const handlePaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (isInputDisabled) return;

    const items = event.clipboardData?.items;
    if (!items) return;

    const files: File[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.kind !== 'file') continue;
      const file = item.getAsFile();
      if (file) files.push(withReadableName(file));
    }

    if (files.length === 0) return;

    event.preventDefault();
    void handleAttachmentAdd(files);
  };

  return (
    <div ref={contentRef} className="flex flex-col gap-3">
      <AttachmentDropzoneOverlay dropzoneRect={dropzoneRect} />
      <CommentsTimeline
        card={card}
        cardId={cardId}
        currentUserId={currentUser?.id}
        pendingComment={pendingComment}
      />

      <div ref={inputContainerRef} className="flex shrink-0 flex-col gap-1 p-1">
        {draftFiles.length > 0 ? (
          <div className="flex flex-wrap gap-2" onMouseDown={preventInputBlur}>
            <DraftFileChips
              activeButtons={COMMENT_DRAFT_BUTTONS}
              disabled={isInputDisabled}
              files={draftFiles}
              onDelete={(index) => setDraftFiles((prev) => prev.filter((_, i) => i !== index))}
            />
          </div>
        ) : null}
        <TextField className="w-full" name="task-chat-input">
          <Label className="sr-only">Сообщение в чате</Label>
          <TextArea
            ref={inputRef}
            className="min-h-[88px] w-full border-1 border-gray-300 rounded-lg"
            disabled={isInputDisabled}
            placeholder="Написать комментарий..."
            rows={4}
            value={message}
            variant="secondary"
            onChange={(e) => setMessage(e.target.value)}
            onPaste={handlePaste}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || e.shiftKey)) {
                e.preventDefault();
                void handleSend();
              }
            }}
          />
        </TextField>
        <div className="flex items-center justify-between gap-1">
          <EmojiPicker
            isDisabled={isInputDisabled}
            placement="top start"
            textareaRef={inputRef}
            onChange={setMessage}
          />
          <div className="flex items-center gap-1">
            <span className="inline-flex" title="Прикрепить файл">
              <AttachmentAddZone
                disabled={isInputDisabled}
                variant="trigger"
                onAttachmentAdd={handleAttachmentAdd}
              >
                <Button
                  isIconOnly
                  aria-label="Прикрепить файл"
                  isDisabled={isInputDisabled}
                  variant="outline"
                  onMouseDown={preventInputBlur}
                >
                  <Paperclip className="size-4" />
                </Button>
              </AttachmentAddZone>
            </span>
            <span className="inline-flex" title="Отправить комментарий">
              <Button
                isIconOnly
                aria-label="Отправить комментарий"
                isDisabled={isInputDisabled || !canSend}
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