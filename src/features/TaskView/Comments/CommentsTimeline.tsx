'use client';

import { useCallback, useMemo, useState } from 'react';
import { useAppDispatch } from '@/redux/hooks';
import { deleteBoardCardAttachment } from '@/redux/taskView/thunks/attachments';
import {
  deleteBoardCardComment,
  updateBoardCardComment,
} from '@/redux/taskView/thunks/comments';
import type { BoardCardComment, BoardCardDetail } from '@/types/features/projects';
import { buildChatTimeline } from '@/features/Projects/utils/commentsUtils';
import { AttachmentBubble } from './AttachmentBubble';
import { CommentBubble } from './CommentBubble';
import { CommentReadersDialog } from './CommentReadersDialog';

interface CommentsTimelineProps {
  card: BoardCardDetail;
  cardId: number;
  currentUserId?: number;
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
  const timeline = useMemo(() => {
    const comments = card.comments ?? [];
    const attachments = card.attachments ?? [];
    const merged = buildChatTimeline(comments, attachments);
    if (!pendingComment) return merged;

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

  const handleUpdateComment = useCallback(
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

  const handleDeleteAttachment = useCallback(
    async (attachmentId: number) => {
      await dispatch(deleteBoardCardAttachment(cardId, attachmentId));
    },
    [cardId, dispatch],
  );

  return (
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
                isOwn={currentUserId === comment.authorId}
                onDelete={handleDeleteComment}
                onShowReaders={
                  comment.id > 0 && card.parentId == null
                    ? () => setReadersCommentId(comment.id)
                    : undefined
                }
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
              isOwn={currentUserId === attachment.authorId}
              onDelete={handleDeleteAttachment}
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
    </div>
  );
}
