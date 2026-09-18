'use client';

import { Check, Pencil, TrashBin } from '@gravity-ui/icons';
import { Button, TextArea, TextField } from '@heroui/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useConfirm } from '@/components/Dialog';
import { WikiText, wrapBareUrls } from '@/components/WikiText';
import type { BoardCardComment } from '@/types/features/projects';
import {
  commentButtonClassName,
  formatChatMessageDate,
  getAuthorColor,
  isCommentEdited,
} from '@/features/Projects/utils/commentsUtils';

type ChatCommentBubbleProps = {
  comment: BoardCardComment;
  isOwn: boolean;
  canEdit: boolean;
  onShowReaders?: () => void;
  onUpdate: (commentId: number, body: string) => Promise<void>;
  onDelete: (commentId: number) => Promise<void>;
};

export function CommentBubble({
  comment,
  isOwn,
  canEdit,
  onShowReaders,
  onUpdate,
  onDelete,
}: ChatCommentBubbleProps) {
  const confirmDialog = useConfirm();
  const containerRef = useRef<HTMLDivElement>(null);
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

  const cancelEdit = useCallback(() => {
    setDraft(comment.body);
    setIsEditing(false);
  }, [comment.body]);

  const handleSave = useCallback(async () => {
    const trimmed = wrapBareUrls(draft.trim());
    if (!trimmed || trimmed === comment.body) {
      setDraft(comment.body);
      setIsEditing(false);
      return;
    }

    setIsBusy(true);
    try {
      await onUpdate(comment.id, trimmed);
      setIsEditing(false);
    } finally {
      setIsBusy(false);
    }
  }, [comment.body, comment.id, draft, onUpdate]);

  useEffect(() => {
    if (!isEditing) return;

    const handlePointerDown = (event: PointerEvent) => {
      const container = containerRef.current;
      if (!container || container.contains(event.target as Node)) return;
      if (isBusy) return;

      const trimmed = draft.trim();
      const unchanged = trimmed === comment.body;

      if (trimmed && !unchanged) {
        void handleSave();
        return;
      }

      cancelEdit();
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
    };
  }, [cancelEdit, comment.body, draft, handleSave, isBusy, isEditing]);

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
        <span className="mb-1 block text-xs font-semibold" style={{ color: authorColor }}>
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
                if (e.key === 'Enter' && e.ctrlKey) {
                  e.preventDefault();
                  const el = e.currentTarget;
                  el.setRangeText('\n', el.selectionStart, el.selectionEnd, 'end');
                  setDraft(el.value);
                  return;
                }
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSave();
                }
                if (e.key === 'Escape') {
                  e.preventDefault();
                  cancelEdit();
                }
              }}
            />
          </TextField>
        ) : (
          <p className="text-foreground text-sm leading-relaxed break-words whitespace-pre-wrap">
            <WikiText text={comment.body} />
          </p>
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

          {isOwn && (
            <span
              aria-hidden={!canEdit}
              className="ms-auto inline-flex h-8 w-[4.25rem] shrink-0 items-center justify-end gap-0.5"
            >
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
                      className={commentButtonClassName}
                      isDisabled={isBusy}
                      size="sm"
                      variant="ghost"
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
