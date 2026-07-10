'use client';

import { Button, Spinner, TextArea } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { toast } from '@/components/Toast';
import { Pagination } from '@/components/Pagination';
import { formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { acknowledgeNews, createNewsComment, fetchNewsComments, fetchNewsDetail } from '@/redux/news/newsThunk';

import {
  isNewsAcknowledged,
  needsNewsAcknowledgment,
} from './newsAcknowledgment';
import { NewsPostCover } from './NewsPostCover';
import { getNewsCoverFallbackUrl, getNewsDetailCoverUrl } from './newsCover';

interface NewsDetailProps {
  postId: number;
}

const COMMENTS_PAGE_SIZE = 10;

export function NewsDetail({ postId }: NewsDetailProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const {
    detail,
    detailLoading,
    detailError,
    comments,
    commentsLoading,
    commentsTotal,
    commentsPage,
    commentsLimit,
    commentsError,
    commentSubmitting,
    acknowledgingPostId,
  } = useAppSelector((state) => state.news);
  const [commentText, setCommentText] = useState('');

  useEffect(() => {
    void dispatch(fetchNewsDetail(postId));
    void dispatch(fetchNewsComments({ postId, page: 1, limit: COMMENTS_PAGE_SIZE }));
  }, [dispatch, postId]);

  const isAcknowledged = detail ? isNewsAcknowledged(detail) : false;
  const canAcknowledge = detail ? needsNewsAcknowledgment(detail) : false;
  const isAcknowledging = acknowledgingPostId === postId;

  const handleAcknowledge = useCallback(async () => {
    try {
      await dispatch(acknowledgeNews(postId));
      toast.success('Статус обновлен', { description: 'Публикация отмечена как ознакомленная.' });
    } catch {
      // Ошибка уже обрабатывается apiFetch
    }
  }, [dispatch, postId]);

  const handleCommentSubmit = useCallback(async () => {
    const trimmed = commentText.trim();
    if (!trimmed || commentSubmitting) {
      return;
    }

    try {
      await dispatch(createNewsComment(postId, trimmed));
      setCommentText('');
    } catch {
      // Ошибка уже обрабатывается apiFetch
    }
  }, [commentSubmitting, commentText, dispatch, postId]);

  const handleCommentsPageChange = useCallback(
    (page: number) => {
      void dispatch(fetchNewsComments({ postId, page, limit: commentsLimit }));
    },
    [commentsLimit, dispatch, postId],
  );

  const commentsTotalPages = Math.max(1, Math.ceil(commentsTotal / Math.max(1, commentsLimit)));

  const files = detail?.files ?? [];
  const title = useMemo(() => detail?.title ?? 'Без заголовка', [detail?.title]);
  const coverUrl = detail ? getNewsDetailCoverUrl(detail) : null;
  const coverFallbackUrl = detail ? getNewsCoverFallbackUrl(detail, coverUrl) : null;

  if (detailLoading && detail === null) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size="lg" color="accent" />
      </div>
    );
  }

  if (detailError && detail === null) {
    return (
      <div className="p-4 text-sm text-danger" role="alert">
        {detailError}
      </div>
    );
  }

  if (detail === null) {
    return null;
  }

  return (
    <div className="p-2 md:p-6">
      <Widget className="w-full">
        <Widget.Header className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <Widget.Description>{detail.type?.label ?? 'Публикация'}</Widget.Description>
            <Button size="sm" variant="secondary" onPress={() => router.push('/news')}>
              К списку
            </Button>
          </div>
          <h1 className="text-xl font-semibold">{title}</h1>
          <div className="text-muted flex flex-wrap items-center gap-2 text-sm">
            <span>{detail.author?.name ?? 'Автор не указан'}</span>
            <span>•</span>
            <span>{detail.createdAt ? formatDateTimeHumanized(detail.createdAt) : 'Дата не указана'}</span>
            {detail.userStatus ? (
              <>
                <span>•</span>
                <span>{detail.userStatus.label}</span>
              </>
            ) : null}
          </div>
          {canAcknowledge ? (
            <Button
              className="w-fit"
              size="sm"
              variant="primary"
              isDisabled={isAcknowledging}
              onPress={handleAcknowledge}
            >
              {isAcknowledging ? 'Сохраняем...' : 'Ознакомлен'}
            </Button>
          ) : null}
        </Widget.Header>

        <Widget.Content className="space-y-4 p-0">
          {coverUrl ? (
            <NewsPostCover
              src={coverUrl}
              fallbackSrc={coverFallbackUrl}
              alt={title}
              variant="detail"
            />
          ) : null}

          <div className="space-y-4 px-4 pb-4 md:px-6 md:pb-6">
            {detail.content ? <p className="whitespace-pre-wrap text-sm">{detail.content}</p> : null}

            <section className="space-y-2">
              <h2 className="text-sm font-semibold">Вложения</h2>
              {files.length === 0 ? (
                <p className="text-muted text-sm">Нет вложений</p>
              ) : (
                <div className="space-y-2">
                  {files.map((file) => (
                    <div key={file.id ?? `${file.title}-${file.downloadUrl}`} className="rounded-lg border p-3 text-sm">
                      <p className="font-medium">{file.title ?? 'Файл'}</p>
                      <p className="text-muted text-xs">{file.extension ? file.extension.toUpperCase() : 'Без расширения'}</p>
                      <div className="mt-2 flex gap-2">
                        {file.downloadUrl ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            onPress={() => window.open(file.downloadUrl ?? '', '_blank', 'noopener,noreferrer')}
                          >
                            Скачать
                          </Button>
                        ) : null}
                        {file.previewUrl ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            onPress={() => window.open(file.previewUrl ?? '', '_blank', 'noopener,noreferrer')}
                          >
                            Предпросмотр
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </Widget.Content>
      </Widget>

      <Widget className="mt-4 w-full">
        <Widget.Header>
          <h2 className="text-base font-semibold">Комментарии ({commentsTotal})</h2>
        </Widget.Header>
        <Widget.Content className="space-y-3">
          {commentsError ? <p className="text-sm text-danger">{commentsError}</p> : null}
          {commentsLoading && comments.length === 0 ? (
            <div className="flex justify-center py-8">
              <Spinner size="md" color="accent" />
            </div>
          ) : null}
          {!commentsLoading && comments.length === 0 ? (
            <p className="text-muted text-sm">Комментариев пока нет.</p>
          ) : null}
          {comments.map((comment) => (
            <article key={comment.id ?? `${comment.createdAt}-${comment.author?.name}`} className="rounded-lg border p-3">
              <div className="text-muted mb-1 flex flex-wrap items-center gap-2 text-xs">
                <span>{comment.author?.name ?? 'Пользователь'}</span>
                <span>•</span>
                <span>{comment.createdAt ? formatDateTimeHumanized(comment.createdAt) : 'Дата не указана'}</span>
              </div>
              <p className="whitespace-pre-wrap text-sm">{comment.content ?? ''}</p>
            </article>
          ))}

          {commentsTotal > COMMENTS_PAGE_SIZE ? (
            <div className="border-default-200 border-t pt-3">
              <Pagination
                className="w-full"
                currentPage={commentsPage}
                totalPages={commentsTotalPages}
                totalItems={commentsTotal}
                itemsPerPage={commentsLimit}
                isLoading={commentsLoading}
                onPageChange={handleCommentsPageChange}
              />
            </div>
          ) : null}

          <div className="space-y-2 border-t pt-3">
            <TextArea
              value={commentText}
              placeholder="Добавить комментарий..."
              rows={3}
              variant="secondary"
              onChange={(event) => setCommentText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  void handleCommentSubmit();
                }
              }}
            />
            <Button size="sm" variant="primary" isDisabled={commentSubmitting || !commentText.trim()} onPress={handleCommentSubmit}>
              {commentSubmitting ? 'Отправка...' : 'Отправить комментарий'}
            </Button>
          </div>
        </Widget.Content>
      </Widget>
    </div>
  );
}
