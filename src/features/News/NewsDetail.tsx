'use client';

import { Button, Spinner, TextArea, Chip, Card, Skeleton } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Comment, File, ArrowDownToLine, TrashBin } from '@gravity-ui/icons';

import { useConfirm } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { Pagination } from '@/components/Pagination';
import { downloadAuthedFile } from '@/lib/download';
import { formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  acknowledgeNews,
  createNewsComment,
  deleteNewsPost,
  fetchNewsComments,
  fetchNewsDetail,
  setNewsPostActive,
} from '@/redux/news/newsThunk';
import type { NewsFile } from '@/types/features/news';
import { AvatarWithNameLetters } from '@/components/AvatarWithNameLetters';
import { getNewsTypeStyle } from './newsTypeStyle';

import { needsNewsAcknowledgment } from './newsAcknowledgment';
import { NewsPostCover } from './NewsPostCover';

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
  const currentUser = useAppSelector((state) => state.auth.user);
  const confirmDialog = useConfirm();
  const [commentText, setCommentText] = useState('');
  const [downloadingFileId, setDownloadingFileId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isTogglingActive, setIsTogglingActive] = useState(false);

  useEffect(() => {
    void dispatch(fetchNewsDetail(postId));
    void dispatch(fetchNewsComments({ postId, page: 1, limit: COMMENTS_PAGE_SIZE }));
  }, [dispatch, postId]);

  const userRoles = currentUser?.roles ?? [];
  const canAcknowledge = detail ? needsNewsAcknowledgment(detail) : false;
  const isAcknowledged = detail ? !needsNewsAcknowledgment(detail) && detail.isRequiredAcknowledgment : false;
  const isAcknowledging = acknowledgingPostId === postId;
  const canManage =
    Boolean(detail) &&
    (userRoles.includes('ROLE_ADMIN') ||
      (userRoles.includes('ROLE_MANAGER') && detail?.author?.id === currentUser?.id));

  const handleAcknowledge = useCallback(async () => {
    try {
      await dispatch(acknowledgeNews(postId));
      toast.success('Статус обновлен', { description: 'Публикация отмечена как ознакомленная.' });
    } catch {
      // Ошибка обрабатывается в apiFetch
    }
  }, [dispatch, postId]);

  const handleDelete = useCallback(async () => {
    const ok = await confirmDialog({
      title: 'Удалить публикацию?',
      message: 'Публикация будет скрыта из ленты.',
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!ok) {
      return;
    }

    setIsDeleting(true);
    try {
      await dispatch(deleteNewsPost(postId));
      toast.success('Публикация удалена');
      router.push('/');
    } catch {
      // Ошибка обрабатывается в apiFetch
    } finally {
      setIsDeleting(false);
    }
  }, [confirmDialog, dispatch, postId, router]);

  const handleToggleActive = useCallback(async () => {
    if (!detail) {
      return;
    }
    const nextActive = !detail.isActive;
    setIsTogglingActive(true);
    try {
      await dispatch(setNewsPostActive(postId, nextActive));
      toast.success(nextActive ? 'Публикация активна' : 'Публикация скрыта из ленты');
    } catch {
      // Ошибка обрабатывается в apiFetch
    } finally {
      setIsTogglingActive(false);
    }
  }, [detail, dispatch, postId]);

  const handleCommentSubmit = useCallback(async () => {
    const trimmed = commentText.trim();
    if (!trimmed || commentSubmitting) {
      return;
    }

    try {
      await dispatch(createNewsComment(postId, trimmed));
      setCommentText('');
      toast.success('Комментарий отправлен');
    } catch {
      // Ошибка обрабатывается в apiFetch
    }
  }, [commentSubmitting, commentText, dispatch, postId]);

  const handleCommentsPageChange = useCallback(
    (page: number) => {
      void dispatch(fetchNewsComments({ postId, page, limit: commentsLimit }));
    },
    [commentsLimit, dispatch, postId],
  );

  const handleDownloadFile = useCallback(async (file: NewsFile) => {
    if (!file.downloadUrl || file.id === null) {
      return;
    }
    const filename = `${file.title ?? 'file'}${file.extension ? `.${file.extension}` : ''}`;
    setDownloadingFileId(file.id);
    try {
      await downloadAuthedFile(file.downloadUrl, filename);
    } catch {
      // Ошибка уже обработана в apiFetch (toast)
    } finally {
      setDownloadingFileId(null);
    }
  }, []);

  const commentsTotalPages = Math.max(1, Math.ceil(commentsTotal / Math.max(1, commentsLimit)));

  const files = detail?.files ?? [];
  const title = detail?.title ?? 'Без заголовка';
  const coverUrl = detail?.coverThumbnailUrl ?? null;
  const typeStyle = detail ? getNewsTypeStyle(detail.type?.value) : null;

  if (detailLoading && detail === null) {
    return (
      <div className="mx-auto max-w-4xl px-2 py-4 md:p-6 space-y-6" aria-busy="true">
        <div className="flex items-center justify-between">
          <Button
            size="sm"
            variant="ghost"
            className="rounded-xl bg-surface font-semibold text-accent backdrop-blur-md hover:bg-surface/90 hover:underline underline-offset-2"
            onPress={() => router.push('/')}
          >
            <ArrowLeft className="size-4" />
            <span>К списку публикаций</span>
          </Button>
        </div>
        <div
          aria-hidden="true"
          className="overflow-hidden rounded-3xl border border-default-200 bg-surface shadow-sm"
        >
          <div className="p-6 md:p-8 space-y-4">
            <Skeleton animationType="pulse" className="h-6 w-24 rounded-full" />
            <Skeleton animationType="pulse" className="h-8 w-3/4 rounded md:h-10" />
          </div>
          <Skeleton animationType="pulse" className="aspect-[21/9] w-full rounded-none" />
          <div className="p-6 md:p-8 space-y-3">
            <Skeleton animationType="pulse" className="h-4 w-full rounded" />
            <Skeleton animationType="pulse" className="h-4 w-full rounded" />
            <Skeleton animationType="pulse" className="h-4 w-2/3 rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (detailError && detail === null) {
    return (
      <div className="mx-auto max-w-4xl p-4 text-sm text-danger" role="alert">
        {detailError}
      </div>
    );
  }

  if (detail === null) {
    return null;
  }

  return (
    <div className="mx-auto max-w-4xl px-2 py-4 md:p-6 space-y-6">
      
      {/* Back button link */}
      <div className="flex items-center justify-between">
        <Button
          size="sm"
          variant="ghost"
          className="rounded-xl bg-surface font-semibold text-accent backdrop-blur-md hover:bg-surface/90 hover:underline underline-offset-2"
          onPress={() => router.push('/')}
        >
          <ArrowLeft className="size-4" />
          <span>К списку публикаций</span>
        </Button>
      </div>

      {/* Main Article Container */}
      <article className="overflow-hidden rounded-3xl border border-default-200 bg-surface shadow-sm">
        
        {/* Big Beautiful Title & Meta in Header */}
        <div id="tour-news-detail-header" className="p-6 md:p-8 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {typeStyle && (
              <Chip size="sm" color={typeStyle.chipColor} variant="soft" className="font-bold">
                {detail.type?.label ?? 'Публикация'}
              </Chip>
            )}
            {detail.isRequiredAcknowledgment && (
              <Chip size="sm" color="warning" variant="soft" className="font-bold">
                Требует ознакомления
              </Chip>
            )}
            {isAcknowledged && (
              <Chip size="sm" color="success" variant="soft" className="font-bold">
                Ознакомлен
              </Chip>
            )}
          </div>

          <h1 className="break-words text-2xl md:text-4xl font-extrabold tracking-tight leading-tight text-foreground">
            {title}
          </h1>

          {canManage && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="danger-soft"
                className="font-bold"
                isPending={isDeleting}
                onPress={() => void handleDelete()}
              >
                {({ isPending }) => (
                  <>
                    {isPending ? <Spinner color="current" size="sm" /> : <TrashBin className="size-4" />}
                    Удалить
                  </>
                )}
              </Button>
              <Button
                size="sm"
                variant="primary"
                className="font-bold"
                isPending={isTogglingActive}
                onPress={() => void handleToggleActive()}
              >
                {({ isPending }) => (
                  <>
                    {isPending ? <Spinner color="current" size="sm" /> : null}
                    {detail.isActive ? 'Отменить публикацию' : 'Опубликовать'}
                  </>
                )}
              </Button>
            </div>
          )}

          {/* Author info card style */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-default-100 pt-4">
            <div className="flex items-center gap-3">
              <AvatarWithNameLetters
                name={detail.author?.name ?? 'Автор'}
                avatarUrl={
                  detail.author?.avatarUrl ??
                  (detail.author?.id && detail.author.id === currentUser?.id ? currentUser.avatarUrl : null)
                }
                className="size-10 border border-default-100"
              />
              <div>
                <span className="block min-w-0 break-words text-sm font-bold text-foreground leading-tight">
                  {detail.author?.name ?? 'Автор не указан'}
                </span>
                <span className="block text-xs text-muted-foreground mt-0.5 font-medium">
                  {detail.createdAt ? formatDateTimeHumanized(detail.createdAt) : 'Дата не указана'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs text-muted-foreground font-medium">
              {detail.userStatus && (
                <Chip size="sm" color="default" variant="soft" className="font-medium text-xs">
                  {detail.userStatus.label}
                </Chip>
              )}
            </div>
          </div>

          {/* Acknowledge Button if required */}
          {canAcknowledge && (
            <div
              id="tour-news-detail-ack"
              className="flex rounded-2xl bg-warning/5 border border-warning/20 p-4 items-center justify-between gap-4"
            >
              <div className="space-y-0.5">
                <span className="block text-sm font-bold text-warning-soft-foreground">Обязательное ознакомление</span>
                <span className="block text-xs text-muted-foreground">Пожалуйста, прочтите текст и подтвердите прочтение</span>
              </div>
              <Button
                size="sm"
                variant="primary"
                className="font-bold px-4"
                isDisabled={isAcknowledging}
                onPress={handleAcknowledge}
              >
                {isAcknowledging ? 'Подтверждение...' : 'Подтвердить прочтение'}
              </Button>
            </div>
          )}
        </div>

        {/* Big gorgeous Cover Image */}
        {coverUrl && (
          <div className="relative border-y border-default-100 bg-default-50 overflow-hidden aspect-[21/9]">
            <NewsPostCover
              src={coverUrl}
              alt={title}
              variant="detail"
              showDivider={false}
            />
          </div>
        )}

        {/* Article Body */}
        <div className="p-6 md:p-8 space-y-6">
          {detail.content ? (
            <div className="prose dark:prose-invert max-w-none min-w-0 break-words text-foreground leading-relaxed text-base whitespace-pre-wrap font-normal">
              {detail.content}
            </div>
          ) : (
            <p className="text-center py-8 text-sm text-muted-foreground italic">Текст отсутствует.</p>
          )}

          {/* Attachments Section */}
          <div id="tour-news-detail-files" className="border-t border-default-100 pt-6 space-y-4">
            <h3 className="text-sm font-bold text-muted uppercase tracking-wider">
              Вложенные файлы ({files.length})
            </h3>
            
            {files.length === 0 ? (
              <p className="text-xs text-muted-foreground">Вложений нет.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {files.map((file) => (
                  <Card
                    key={file.id ?? `${file.title}-${file.downloadUrl}`}
                    className="flex flex-row items-center gap-3 p-3 border border-default-100 hover:border-accent/30 transition-colors duration-200"
                  >
                    {file.previewUrl ? (
                      <div className="size-10 shrink-0 overflow-hidden rounded-xl border border-default-100 bg-default-50">
                        {/* Публичное превью LiipImagine (/media/cache) — без JWT. */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={file.previewUrl}
                          alt={file.title ?? 'Вложение'}
                          className="size-full object-cover"
                          loading="lazy"
                          decoding="async"
                        />
                      </div>
                    ) : (
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
                        <File className="size-5" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <h4 className="text-xs font-bold text-foreground truncate" title={file.title ?? 'Файл'}>
                        {file.title ?? 'Файл'}
                      </h4>
                      <p className="text-[10px] text-muted-foreground mt-0.5 font-medium uppercase">
                        {file.extension ?? 'BIN'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      {file.downloadUrl && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 w-8 min-w-8 p-0 rounded-lg text-muted-foreground hover:text-foreground"
                          isDisabled={downloadingFileId === file.id}
                          onPress={() => void handleDownloadFile(file)}
                        >
                          {downloadingFileId === file.id ? (
                            <Spinner size="sm" color="accent" />
                          ) : (
                            <ArrowDownToLine className="size-4" />
                          )}
                        </Button>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>
      </article>

      {/* Discussion stream below article */}
      <Widget
        id="tour-news-detail-comments"
        className="w-full rounded-3xl border border-default-200 bg-surface shadow-sm"
      >
        <Widget.Header className="flex items-center justify-between border-b border-default-100 pb-3 p-6">
          <div className="flex items-center gap-2">
            <Comment className="size-5 text-accent" />
            <h2 className="text-base font-bold text-foreground">Обсуждение публикации</h2>
          </div>
          <Chip size="sm" color="default" className="font-bold">
            {commentsTotal}
          </Chip>
        </Widget.Header>

        <Widget.Content className="p-6 space-y-4">
          {commentsError && (
            <p className="rounded-xl bg-danger/10 p-3 text-sm text-danger border border-danger/20" role="alert">
              {commentsError}
            </p>
          )}

          {/* New Comment Text Area */}
          <div className="flex gap-3">
            <AvatarWithNameLetters
              name={currentUser?.respectname ?? 'Вы'}
              avatarUrl={currentUser?.avatarUrl}
              className="size-10 shrink-0 border border-default-100"
            />
            <div className="flex-1 space-y-2">
              <TextArea
                id="tour-news-detail-comment-input"
                value={commentText}
                placeholder="Оставьте свой комментарий..."
                rows={3}
                variant="secondary"
                className="w-full rounded-2xl"
                onChange={(event) => setCommentText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    void handleCommentSubmit();
                  }
                }}
              />
              <div className="flex justify-end">
                <Button
                  size="sm"
                  variant="primary"
                  className="font-bold px-4 h-8"
                  isDisabled={commentSubmitting || !commentText.trim()}
                  onPress={handleCommentSubmit}
                >
                  {commentSubmitting ? 'Отправка...' : 'Прокомментировать'}
                </Button>
              </div>
            </div>
          </div>

          {/* Comments list stream */}
          <div className="space-y-4 pt-4 border-t border-default-100">
            {commentsLoading && comments.length === 0 ? (
              <div className="flex justify-center py-8">
                <Spinner size="md" color="accent" />
              </div>
            ) : comments.length === 0 ? (
              <p className="text-center py-6 text-sm text-muted-foreground">Комментариев пока нет. Напишите первый комментарий!</p>
            ) : (
              <div className="space-y-3.5">
                {comments.map((comment) => (
                  <article
                    key={comment.id ?? `${comment.createdAt}-${comment.author?.name}`}
                    className="flex gap-3 p-3.5 rounded-2xl border border-default-100/80 bg-default-50/40"
                  >
                    <AvatarWithNameLetters
                      name={comment.author?.name ?? 'Пользователь'}
                      avatarUrl={
                        comment.author?.avatarUrl ??
                        (comment.author?.id && comment.author.id === currentUser?.id ? currentUser.avatarUrl : null)
                      }
                      className="size-8 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-foreground">
                          {comment.author?.name ?? 'Пользователь'}
                        </span>
                        <span className="text-[10px] text-muted-foreground font-medium">
                          {comment.createdAt ? formatDateTimeHumanized(comment.createdAt) : ''}
                        </span>
                      </div>
                      <p className="min-w-0 break-words text-sm text-foreground/90 whitespace-pre-wrap mt-1.5 leading-relaxed font-normal">
                        {comment.content ?? ''}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </Widget.Content>

        {commentsTotal > COMMENTS_PAGE_SIZE && (
          <Widget.Footer className="border-t border-default-100/80 p-4">
            <Pagination
              className="w-full"
              currentPage={commentsPage}
              totalPages={commentsTotalPages}
              totalItems={commentsTotal}
              itemsPerPage={commentsLimit}
              isLoading={commentsLoading}
              onPageChange={handleCommentsPageChange}
            />
          </Widget.Footer>
        )}
      </Widget>
    </div>
  );
}
