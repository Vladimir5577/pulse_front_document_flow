'use client';

import { useCallback, useEffect, useMemo } from 'react';
import { useAppDispatch } from '@/redux/hooks';
import { deleteBoardCardAttachment } from '@/redux/projects/projectsThunkAttachments';
import {
  deleteBoardCardComment,
  updateBoardCardComment,
} from '@/redux/projects/projectsThunkComments';
import type { BoardCardComment, BoardCardDetail } from '@/types/features/projects';
import { buildChatTimeline } from '../../../../../utils/commentsUtils';
import { AttachmentBubble } from './AttachmentBubble';
import { CommentBubble } from './CommentBubble';

interface CommentsTimelineProps {
  card: BoardCardDetail;
  cardId: number;
  currentUserId?: number;
  pendingComment: BoardCardComment | null;
  onLastTimelineKeyChange?: (key: string | null) => void;
}

export function CommentsTimeline({
  card,
  cardId,
  currentUserId,
  pendingComment,
  onLastTimelineKeyChange,
}: CommentsTimelineProps) {
  const dispatch = useAppDispatch();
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

  const lastTimelineKey = useMemo(() => {
    const last = timeline.at(-1);
    if (!last) return null;
    return last.type === 'comment' ? `comment-${last.data.id}` : `attachment-${last.data.id}`;
  }, [timeline]);

  useEffect(() => {
    onLastTimelineKeyChange?.(lastTimelineKey);
  }, [lastTimelineKey, onLastTimelineKeyChange]);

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
    </div>
  );
}
