'use client';

import { Check, Pencil, TrashBin } from '@gravity-ui/icons';
import { Button, TextArea, TextField } from '@heroui/react';
import { useState } from 'react';
import { useConfirm } from '@/components/Dialog';
import type { BoardCardComment } from '@/types/features/projects';
import {
  commentButtonClassName,
  formatChatMessageDate,
  getAuthorColor,
  isCommentEdited,
} from '../../../../../utils/commentsUtils';

type ChatCommentBubbleProps = {
  comment: BoardCardComment;
  isOwn: boolean;
  canEdit: boolean;
  onUpdate: (commentId: number, body: string) => Promise<void>;
  onDelete: (commentId: number) => Promise<void>;
};

export function CommentBubble({
  comment,
  isOwn,
  canEdit,
  onUpdate,
  onDelete,
}: ChatCommentBubbleProps) {
  const confirmDialog = useConfirm();
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(comment.body);
  const [isBusy, setIsBusy] = useState(false);

  const authorColor = getAuthorColor(comment.authorName);
  const mixPercent = isOwn ? 18 : 10;

  const handleSave = async () => {
    const trimmed = draft.trim();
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
  };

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
    >
      <div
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
              aria-label="Редактировать комментарий"
              autoFocus
              className="box-border min-h-[72px] w-full max-w-full"
              disabled={isBusy}
              rows={3}
              value={draft}
              variant="secondary"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSave();
                }
                if (e.key === 'Escape') {
                  e.preventDefault();
                  setDraft(comment.body);
                  setIsEditing(false);
                }
              }}
            />
          </TextField>
        ) : (
          <p className="text-foreground text-sm leading-relaxed break-words whitespace-pre-wrap">
            {comment.body}
          </p>
        )}

        <div className="text-muted mt-1.5 flex flex-wrap items-center gap-1 text-xs">
          <span>
            {formatChatMessageDate(comment.createdAt)}
            {isCommentEdited(comment) && <span className="ms-1 italic">(ред.)</span>}
          </span>

          {isOwn && (
            <span
              aria-hidden={!canEdit}
              className="ms-1 inline-flex h-8 w-[4.25rem] shrink-0 items-center justify-end gap-0.5"
            >
              {canEdit && (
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
