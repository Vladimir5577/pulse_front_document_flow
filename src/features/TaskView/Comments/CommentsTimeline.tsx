'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { getAttachmentPreviewKind } from '@/components/Attachments/utils';
import {
  DialogFilesPreviewer,
  type PreviewFileItem,
} from '@/components/DialogFilesPreviewer';
import { useAppDispatch } from '@/redux/hooks';
import { kanbanAttachmentsPath } from '@/redux/taskView/thunks/attachments';
import {
  deleteBoardCardComment,
  updateBoardCardComment,
} from '@/redux/taskView/thunks/comments';
import type { BoardCardComment, BoardCardDetail } from '@/types/features/projects';
import { CommentBubble } from './CommentBubble';
import { CommentReadersDialog } from './CommentReadersDialog';

interface CommentsTimelineProps {
  card: BoardCardDetail;
  cardId: number;
  currentUserId?: number;
  /** Отправляемый комментарий. `id > 0` — уже создан, догружаются файлы: подменяет собой настоящий. */
  pendingComment: BoardCardComment | null;
}

export function CommentsTimeline({
  card,
  cardId,
  currentUserId,
  pendingComment,
}: CommentsTimelineProps) {
  const dispatch = useAppDispatch();
  const [readersCommentId, setReadersCommentId] = useState<number | null>(null);
  const [previewKey, setPreviewKey] = useState<string | null>(null);

  useEffect(() => {
    setPreviewKey(null);
  }, [cardId]);
  const timeline = useMemo(() => {
    const comments = card.comments ?? [];
    if (!pendingComment) return comments;

    // Комната задачи могла принести созданный комментарий раньше ответа POST.
    const alreadySaved =
      pendingComment.id <= 0 &&
      pendingComment.body !== '' &&
      comments.some(
        (comment) =>
          comment.id > 0 &&
          comment.body === pendingComment.body &&
          comment.authorId === pendingComment.authorId,
      );
    if (alreadySaved) return comments;

    return [...comments.filter((comment) => comment.id !== pendingComment.id), pendingComment];
  }, [card.comments, pendingComment]);

  const previewEntries = useMemo(() => {
    const result: Array<{ key: string; item: PreviewFileItem }> = [];
    for (const comment of timeline) {
      if (comment === pendingComment) continue;
      const basePath = kanbanAttachmentsPath(cardId, comment.id);
      for (const attachment of comment.attachments ?? []) {
        const key = `${comment.id}:${attachment.id}`;
        const downloadUrl = `${basePath}/${attachment.id}/download`;
        result.push({
          key,
          item: {
            id: key,
            kind: getAttachmentPreviewKind(attachment),
            filename: attachment.filename,
            url: `${downloadUrl}?inline=1`,
            downloadUrl,
          },
        });
      }
    }
    return result;
  }, [cardId, pendingComment, timeline]);

  const activePreviewIndex =
    previewKey != null ? previewEntries.findIndex((entry) => entry.key === previewKey) : -1;

  const handleSaveComment = useCallback(
    async (commentId: number, body: string) => {
      await dispatch(updateBoardCardComment(cardId, commentId, body));
    },
    [cardId, dispatch],
  );

  const handleDeleteComment = useCallback(
    async (commentId: number) => {
      await dispatch(deleteBoardCardComment(cardId, commentId));
    },
    [cardId, dispatch],
  );

  return (
    <div className="border-separator flex flex-col gap-3 rounded-lg pt-1">
      {timeline.length === 0 ? (
        <div className="text-muted text-sm">Нет комментариев</div>
      ) : (
        timeline.map((comment) => {
          const isPending = comment === pendingComment;
          return (
            <CommentBubble
              key={`comment-${comment.id}`}
              canEdit={!isPending && !card.isArchived}
              cardId={cardId}
              comment={comment}
              isOwn={currentUserId === comment.authorId}
              isPending={isPending}
              onAttachmentPreview={
                !isPending
                  ? (attachmentId) => setPreviewKey(`${comment.id}:${attachmentId}`)
                  : undefined
              }
              onDelete={handleDeleteComment}
              onSave={handleSaveComment}
              onShowReaders={
                !isPending && card.parentId == null
                  ? () => setReadersCommentId(comment.id)
                  : undefined
              }
            />
          );
        })
      )}
      {readersCommentId != null ? (
        <CommentReadersDialog
          cardId={cardId}
          commentId={readersCommentId}
          isOpen
          onOpenChange={(open) => {
            if (!open) setReadersCommentId(null);
          }}
        />
      ) : null}
      {activePreviewIndex >= 0 ? (
        <DialogFilesPreviewer
          activeIndex={activePreviewIndex}
          files={previewEntries.map((entry) => entry.item)}
          isOpen
          onActiveIndexChange={(nextIndex) => {
            const next = previewEntries[nextIndex];
            if (next) setPreviewKey(next.key);
          }}
          onOpenChange={(open) => {
            if (!open) setPreviewKey(null);
          }}
        />
      ) : null}
    </div>
  );
}
