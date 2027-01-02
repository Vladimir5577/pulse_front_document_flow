'use client';

import { Check, Pencil, TrashBin, Xmark } from '@gravity-ui/icons';
import { Button, TextArea, TextField } from '@heroui/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { kanbanAttachmentsPath } from '@/redux/taskView/thunks/attachments';
import { useConfirm } from '@/components/Dialog';
import { EmojiPicker } from '@/components/EmojiPicker';
import { WikiText, wrapBareUrls } from '@/components/WikiText';
import type { BoardCardComment } from '@/types/features/projects';
import {
  commentButtonClassName,
  formatChatMessageDate,
  getAuthorColor,
  isCommentEdited,
} from '@/features/Projects/utils/commentsUtils';
import { AUTOSEND_ON_BLUR_STORAGE_KEY } from '@/features/Settings/AutosendOnBlurToggle';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import type { AttachmentFileButton } from '@/components/Attachments/AttachmentFile';
import { CommentFile } from './CommentFile';

const COMMENT_VIEW_BUTTONS: readonly AttachmentFileButton[] = ['download'];

type ChatCommentBubbleProps = {
  cardId: number;
  comment: BoardCardComment;
  isOwn: boolean;
  canEdit: boolean;
  /** Файлы ещё летят на сервер (пузырь-черновик). */
  isPending?: boolean;
  onShowReaders?: () => void;
  onAttachmentPreview?: (attachmentId: number) => void;
  onSave: (commentId: number, body: string) => Promise<void>;
  onDelete: (commentId: number) => Promise<void>;
};

export function CommentBubble({
  cardId,
  comment,
  isOwn,
  canEdit,
  isPending = false,
  onShowReaders,
  onAttachmentPreview,
  onSave,
  onDelete,
}: ChatCommentBubbleProps) {
  const confirmDialog = useConfirm();
  const [getAutosendOnBlur] = useLocalStorage<boolean>(AUTOSEND_ON_BLUR_STORAGE_KEY);
  const containerRef = useRef<HTMLDivElement>(null);
  // Клик по вложению выключает сохранение по клику снаружи до закрытия задачи.
  const outsideSaveDisabledRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(comment.body);
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    if (!isEditing) {
      setDraft(comment.body);
    }
  }, [comment.body, isEditing]);

  useEffect(() => {
    if (!isEditing) return;

    requestAnimationFrame(() => {
      const textarea = textareaRef.current;
      if (!textarea || textarea.disabled) return;
      textarea.focus();
      const len = textarea.value.length;
      textarea.setSelectionRange(len, len);
      textarea.scrollTop = textarea.scrollHeight;
    });
  }, [isEditing]);

  const authorColor = getAuthorColor(comment.authorName);
  const mixPercent = isOwn ? 18 : 10;
  const files = comment.attachments ?? [];
  const wouldBeEmpty = !draft.trim() && files.length === 0;

  const cancelEdit = useCallback(() => {
    setDraft(comment.body);
    setIsEditing(false);
  }, [comment.body]);

  const handleSave = useCallback(async () => {
    const trimmed = wrapBareUrls(draft.trim());
    if (trimmed === comment.body) {
      cancelEdit();
      return;
    }
    if (wouldBeEmpty) return;

    setIsBusy(true);
    try {
      await onSave(comment.id, trimmed);
      cancelEdit();
    } catch {
      // Текст остаётся в черновике — можно сохранить ещё раз. Тост показывает apiFetch.
    } finally {
      setIsBusy(false);
    }
  }, [cancelEdit, comment.body, comment.id, draft, onSave, wouldBeEmpty]);

  useEffect(() => {
    if (!isEditing) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest('[data-attachment-tile]')) {
        outsideSaveDisabledRef.current = true;
      }
      if (outsideSaveDisabledRef.current) return;

      const container = containerRef.current;
      if (!container || container.contains(event.target as Node)) return;
      // Пикер смайликов рендерится в портале — клик по нему не должен сохранять/закрывать редактор.
      if (event.target instanceof Element && event.target.closest('[data-emoji-picker]')) return;
      if (isBusy) return;

      const changed = draft.trim() !== comment.body;
      if (getAutosendOnBlur() !== true) {
        if (!changed || wouldBeEmpty) cancelEdit();
        return;
      }

      if (changed && !wouldBeEmpty) {
        void handleSave();
        return;
      }

      cancelEdit();
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
    };
  }, [cancelEdit, comment.body, draft, getAutosendOnBlur, handleSave, isBusy, isEditing, wouldBeEmpty]);

  const handleDelete = async () => {
    const confirmed = await confirmDialog({
      title: 'Удалить комментарий?',
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!confirmed) return;

    setIsBusy(true);
    try {
      await onDelete(comment.id);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div
      className={
        isEditing
          ? 'flex w-full'
          : `flex max-w-[92%] ${isOwn ? 'ms-auto justify-end' : 'me-auto justify-start'}`
      }
      data-comment-id={comment.id > 0 ? comment.id : undefined}
    >
      <div
        ref={containerRef}
        className={`min-w-0 rounded-xl border-s-2 px-3 py-2${isEditing ? ' w-full' : ''}`}
        style={{
          borderLeftColor: authorColor,
          borderRightColor: isOwn ? authorColor : 'transparent',
          backgroundColor: `color-mix(in srgb, ${authorColor} ${mixPercent}%, transparent)`,
        }}
      >
        <span
          className="mb-1 block text-xs font-semibold"
          style={{ color: `color-mix(in srgb, ${authorColor} 30%, var(--foreground))` }}
        >
          {comment.authorName}
        </span>

        {isEditing ? (
          <TextField className="w-full" name={`edit-comment-${comment.id}`}>
            <TextArea
              ref={textareaRef}
              aria-label="Редактировать комментарий"
              className="box-border min-h-[72px] w-full max-w-full"
              disabled={isBusy}
              rows={3}
              value={draft}
              variant="secondary"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  cancelEdit();
                  return;
                }
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || e.shiftKey)) {
                  e.preventDefault();
                  void handleSave();
                }
              }}
            />
          </TextField>
        ) : comment.body ? (
          <p className="text-foreground text-sm leading-relaxed break-words whitespace-pre-wrap">
            <WikiText text={comment.body} />
          </p>
        ) : null}

        {files.length > 0 && (
          <div className={`flex flex-wrap gap-2${comment.body || isEditing ? ' mt-2' : ''}`}>
            {files.map((attachment) => (
              <CommentFile
                key={attachment.id}
                activeButtons={COMMENT_VIEW_BUTTONS}
                attachment={attachment}
                isPending={isPending}
                path={kanbanAttachmentsPath(cardId, comment.id)}
                onPreview={
                  onAttachmentPreview ? () => onAttachmentPreview(attachment.id) : undefined
                }
              />
            ))}
          </div>
        )}

        <div className="text-muted mt-1.5 flex w-full flex-wrap items-center gap-1 text-xs">
          <span>
            {formatChatMessageDate(comment.createdAt)}
            {isCommentEdited(comment) && <span className="ms-1 italic">(ред.)</span>}
          </span>

          {onShowReaders && !isEditing && (
            <span className="inline-flex" title="Кто просмотрел">
              <Button
                isIconOnly
                aria-label="Кто просмотрел"
                className="text-muted h-5 w-5 min-w-5"
                size="sm"
                variant="ghost"
                onPress={onShowReaders}
              >
                <Check className="size-3.5" />
              </Button>
            </span>
          )}

          {isOwn && (canEdit || isPending) && (
            <span
              aria-hidden={!canEdit}
              className={`ms-auto inline-flex h-8 shrink-0 items-center justify-end ${
                isEditing ? 'gap-1' : 'w-[4.25rem] gap-0.5'
              }`}
            >
              {canEdit && isEditing && (
                <EmojiPicker
                  isDisabled={isBusy}
                  placement="top end"
                  size="sm"
                  textareaRef={textareaRef}
                  onChange={setDraft}
                />
              )}
              {canEdit && isEditing && (
                <span className="inline-flex" title="Отменить">
                  <Button
                    isIconOnly
                    aria-label="Отменить"
                    isDisabled={isBusy}
                    size="sm"
                    variant="tertiary"
                    onPress={cancelEdit}
                  >
                    <Xmark className="size-3.5" />
                  </Button>
                </span>
              )}
              {canEdit && !isEditing && (
                <span className="inline-flex" title="Удалить комментарий">
                  <Button
                    isIconOnly
                    aria-label="Удалить комментарий"
                    className={commentButtonClassName}
                    isDisabled={isBusy}
                    size="sm"
                    variant="ghost"
                    onPress={() => void handleDelete()}
                  >
                    <TrashBin className="size-3.5" />
                  </Button>
                </span>
              )}
              {canEdit &&
                (isEditing ? (
                  <span className="inline-flex" title="Сохранить комментарий">
                    <Button
                      isIconOnly
                      aria-label="Сохранить комментарий"
                      isDisabled={isBusy || wouldBeEmpty}
                      size="sm"
                      variant="primary"
                      onPress={() => void handleSave()}
                    >
                      <Check className="size-3.5" />
                    </Button>
                  </span>
                ) : (
                  <span className="inline-flex" title="Редактировать комментарий">
                    <Button
                      isIconOnly
                      aria-label="Редактировать комментарий"
                      className={commentButtonClassName}
                      isDisabled={isBusy}
                      size="sm"
                      variant="ghost"
                      onPress={() => {
                        setDraft(comment.body);
                        setIsEditing(true);
                      }}
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                  </span>
                ))}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
