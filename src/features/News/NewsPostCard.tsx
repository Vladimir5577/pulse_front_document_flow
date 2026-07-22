'use client';

import { Button, Chip, TextArea, Spinner } from '@heroui/react';
import { Card } from '@heroui/react';
import Link from 'next/link';
import { useCallback, useEffect, useState, useRef } from 'react';
import { Comment, Check, Copy, Paperclip, ArrowDownToLine } from '@gravity-ui/icons';

import { toast } from '@/components/Toast';
import { apiFetch } from '@/lib/api';
import { formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { acknowledgeNews } from '@/redux/news/newsThunk';
import type { NewsDetail, NewsItem, NewsComment, NewsCommentsResponse } from '@/types/features/news';
import { AvatarWithNameLetters } from '@/components/AvatarWithNameLetters';

import { isNewsAcknowledged, needsNewsAcknowledgment } from './newsAcknowledgment';
import { NewsPostCover } from './NewsPostCover';
import { getNewsCoverFallbackUrl, getNewsFeedCoverUrl } from './newsCover';
import { normalizeNewsDetail } from './newsNormalize';
import { getNewsTypeStyle } from './newsTypeStyle';

interface NewsPostCardProps {
  item: NewsItem;
}

export function NewsPostCard({ item }: NewsPostCardProps) {
  const dispatch = useAppDispatch();
  const acknowledgingPostId = useAppSelector((state) => state.news.acknowledgingPostId);
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const currentUser = useAppSelector((state) => state.auth.user);

  const needsAcknowledgment = needsNewsAcknowledgment(item);
  const isAcknowledged = isNewsAcknowledged(item);
  const isAcknowledging = acknowledgingPostId === item.id;

  const author = item.author?.name ?? 'Автор не указан';
  const authorAvatarUrl =
    item.author?.avatarUrl ??
    (item.author?.id && item.author.id === currentUser?.id ? currentUser.avatarUrl : null);
  const dateLabel = item.createdAt ? formatDateTimeHumanized(item.createdAt) : 'Дата не указана';
  const typeStyle = getNewsTypeStyle(item.type?.value);
  const detailHref = `/news/${item.id}`;

  // Текст поста - сворачиваемый/разворачиваемый
  const [isExpanded, setIsExpanded] = useState(false);
  const isLongText = (item.content ?? '').length > 280;
  const displayedContent = isLongText && !isExpanded 
    ? `${item.content?.substring(0, 280)}...` 
    : item.content;

  // Обложка берётся из ленты; если её там нет — один раз подгружаем из деталей.
  const listCover = getNewsFeedCoverUrl(item);
  const [fallbackCover, setFallbackCover] = useState<NewsDetail | null>(null);
  const coverSource = listCover ? item : fallbackCover;
  const coverUrl = coverSource ? getNewsFeedCoverUrl(coverSource) : null;
  const coverFallbackUrl = coverSource ? getNewsCoverFallbackUrl(coverSource, coverUrl) : null;
  const coverAlt = item.title ?? 'Обложка публикации';

  // Локальное состояние комментариев для инлайн-просмотра в ленте
  const [showComments, setShowComments] = useState(false);
  const [localComments, setLocalComments] = useState<NewsComment[]>([]);
  const [commentsCount, setCommentsCount] = useState(item.commentCount);
  const [loadingComments, setLoadingComments] = useState(false);
  const [newCommentText, setNewCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  const authHeaders = useCallback(
    () => ({ Authorization: `Bearer ${accessToken}` }),
    [accessToken],
  );

  useEffect(() => {
    if (listCover) {
      return;
    }

    let active = true;

    void apiFetch<NewsDetail>(`/spa/api/posts/${item.id}`, {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders(),
    })
      .then((data) => {
        if (active) {
          setFallbackCover(normalizeNewsDetail(data as unknown as Record<string, unknown>));
        }
      })
      .catch(() => {
        // Ошибка уже обработана apiFetch (toast)
      });

    return () => {
      active = false;
    };
  }, [authHeaders, item.id, listCover]);

  // Загрузка комментариев при раскрытии блока
  useEffect(() => {
    if (!showComments) {
      return;
    }

    let active = true;
    setLoadingComments(true);

    apiFetch<NewsCommentsResponse>(`/spa/api/posts/${item.id}/comments?offset=0&limit=50`, {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders(),
    })
      .then((data) => {
        if (active) {
          setLocalComments(data.items);
          setCommentsCount(data.total);
        }
      })
      .catch(() => {
        // Ошибка обработана
      })
      .finally(() => {
        if (active) {
          setLoadingComments(false);
        }
      });

    return () => {
      active = false;
    };
  }, [authHeaders, item.id, showComments]);

  const handleAcknowledge = useCallback(async () => {
    if (!needsAcknowledgment || isAcknowledging) {
      return;
    }

    try {
      await dispatch(acknowledgeNews(item.id));
      toast.success('Статус обновлен', { description: 'Публикация отмечена как ознакомленная.' });
    } catch {
      // Ошибка обрабатывается в apiFetch
    }
  }, [dispatch, isAcknowledging, item.id, needsAcknowledgment]);

  const handleCommentSubmit = useCallback(async () => {
    const trimmed = newCommentText.trim();
    if (!trimmed || submittingComment) {
      return;
    }

    setSubmittingComment(true);
    try {
      const created = await apiFetch<NewsComment>(`/spa/api/posts/${item.id}/comments`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          ...authHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ content: trimmed }),
      });

      setLocalComments((prev) => [created, ...prev]);
      setCommentsCount((prev) => prev + 1);
      setNewCommentText('');
      toast.success('Комментарий добавлен');
    } catch {
      // Ошибка обработана
    } finally {
      setSubmittingComment(false);
    }
  }, [authHeaders, item.id, newCommentText, submittingComment]);

  const handleShare = useCallback(() => {
    const shareUrl = `${window.location.origin}/news/${item.id}`;
    void navigator.clipboard.writeText(shareUrl).then(() => {
      toast.success('Ссылка скопирована', { description: 'Ссылка на публикацию скопирована в буфер обмена.' });
    });
  }, [item.id]);

  return (
    <Card
      role="article"
      className={`relative overflow-hidden border border-default-200 bg-surface p-4 shadow-sm transition-all duration-200 hover:shadow-md ${
        needsAcknowledgment ? 'border-warning/35 bg-[color-mix(in_oklab,var(--warning)_8%,var(--surface))] ring-1 ring-warning/10' : ''
      }`}
    >
      {/* 1. Header with Author and Status */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <AvatarWithNameLetters
            name={author}
            avatarUrl={authorAvatarUrl}
            className="size-10 border border-default-100"
          />
          <div>
            <span className="block text-sm font-bold text-foreground leading-tight">
              {author}
            </span>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5 font-medium">
              <span>{dateLabel}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Chip size="sm" color={typeStyle.chipColor} variant="soft" className="font-bold scale-95">
            {item.type?.label ?? 'Публикация'}
          </Chip>
          {item.isRequiredAcknowledgment && (
            <Chip size="sm" color="warning" variant="soft" className="font-bold scale-95">
              Обязательно
            </Chip>
          )}
        </div>
      </div>

      {/* 2. Post Title & Description */}
      <div className="mt-3.5 space-y-2">
        <h3 className="min-w-0 break-words text-base font-extrabold md:text-lg text-foreground hover:text-accent transition-colors">
          <Link href={detailHref} className="text-accent hover:underline underline-offset-2 leading-snug break-words">
            {item.title ?? 'Без заголовка'}
          </Link>
        </h3>

        {/* Expandable text body */}
        {item.content && (
          <div className="min-w-0 text-sm text-foreground whitespace-pre-line break-words leading-relaxed font-normal">
            <p className="break-words">{displayedContent}</p>
            {isLongText && (
              <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="mt-1 text-xs font-bold text-accent hover:underline focus:outline-none"
              >
                {isExpanded ? 'Свернуть' : 'Читать полностью'}
              </button>
            )}
          </div>
        )}
      </div>

      {/* 3. Cover image */}
      {coverUrl && (
        <div className="mt-3 overflow-hidden rounded-xl border border-default-100 bg-default-50">
          <Link href={detailHref} className="block group">
            <NewsPostCover
              src={coverUrl}
              fallbackSrc={coverFallbackUrl}
              alt={coverAlt}
              variant="feed"
              showDivider={false}
            />
          </Link>
        </div>
      )}

      {/* 4. Stats Counters Bar */}
      <div className="mt-4 flex items-center justify-between border-t border-default-100/60 pt-3 text-xs text-muted-foreground font-medium">
        <div className="flex items-center gap-3">
          {item.isRequiredAcknowledgment && (
            <div className="flex items-center gap-1 text-success font-semibold">
              <Check className="size-4" />
              <span>
                {isAcknowledged ? 'Вы ознакомились' : 'Требуется ознакомление'}
              </span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={() => setShowComments(!showComments)}
            className="hover:text-accent hover:underline transition-colors"
          >
            Комментарии: {commentsCount}
          </button>
        </div>
      </div>

      {/* 5. Post Actions Bar */}
      <div className="mt-2.5 flex items-center gap-2 border-t border-default-100/60 pt-2">
        {item.isRequiredAcknowledgment && !isAcknowledged && (
          <Button
            size="sm"
            variant="primary"
            className="flex-1 font-bold h-9 rounded-xl"
            isDisabled={isAcknowledging}
            onPress={handleAcknowledge}
          >
            {isAcknowledging ? 'Ознакомление...' : 'Ознакомиться'}
          </Button>
        )}

        {item.isRequiredAcknowledgment && isAcknowledged && (
          <div className="flex-1 flex h-9 items-center justify-center gap-1.5 rounded-xl border border-success-200 bg-success/5 text-xs font-bold text-success select-none">
            <Check className="size-4" />
            <span>Ознакомлен</span>
          </div>
        )}

        <Button
          size="sm"
          variant="secondary"
          className={`flex-1 font-semibold h-9 rounded-xl ${showComments ? 'bg-accent/10 text-accent border-accent/20' : ''}`}
          onPress={() => setShowComments(!showComments)}
        >
          <Comment className="size-4" />
          <span>Комментарии ({commentsCount})</span>
        </Button>

        <Button
          size="sm"
          variant="ghost"
          className="font-semibold h-9 rounded-xl text-muted-foreground hover:text-foreground shrink-0"
          onPress={handleShare}
        >
          <Copy className="size-4" />
        </Button>
      </div>

      {/* 6. Expandable Social Comment Section */}
      {showComments && (
        <div className="mt-4 border-t border-default-100 pt-3.5 space-y-3.5">
          <h4 className="text-xs font-bold text-muted uppercase tracking-wider px-1">
            Обсуждение ({commentsCount})
          </h4>

          {/* Quick inline comment write form */}
          <div className="flex items-start gap-2.5">
            <AvatarWithNameLetters
              name={currentUser?.respectname ?? 'Вы'}
              avatarUrl={currentUser?.avatarUrl}
              className="size-8 shrink-0 border border-default-100"
            />
            <div className="flex-1 space-y-2">
              <TextArea
                value={newCommentText}
                placeholder="Напишите комментарий..."
                rows={1}
                variant="secondary"
                className="w-full text-xs min-h-[40px] max-h-[120px] rounded-xl"
                onChange={(event) => setNewCommentText(event.target.value)}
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
                  className="h-7 min-h-7 rounded-lg text-xs font-bold px-3"
                  isDisabled={submittingComment || !newCommentText.trim()}
                  onPress={handleCommentSubmit}
                >
                  {submittingComment ? 'Отправка...' : 'Отправить'}
                </Button>
              </div>
            </div>
          </div>

          {/* Comments List */}
          <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
            {loadingComments ? (
              <div className="flex justify-center py-6">
                <Spinner size="sm" color="accent" />
              </div>
            ) : localComments.length === 0 ? (
              <p className="text-center py-4 text-xs text-muted-foreground">
                Комментариев пока нет. Будьте первыми!
              </p>
            ) : (
              localComments.map((comment) => (
                <article
                  key={comment.id ?? `${comment.createdAt}-${comment.author?.name}`}
                  className="flex items-start gap-2.5 rounded-xl bg-default-50/50 p-2.5 border border-default-100/60"
                >
                  <AvatarWithNameLetters
                    name={comment.author?.name ?? 'Пользователь'}
                    avatarUrl={
                      comment.author?.avatarUrl ??
                      (comment.author?.id && comment.author.id === currentUser?.id
                        ? currentUser.avatarUrl
                        : null)
                    }
                    className="size-7 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-foreground truncate">
                        {comment.author?.name ?? 'Пользователь'}
                      </span>
                      <span className="text-[10px] text-muted-foreground font-medium shrink-0">
                        {comment.createdAt ? formatDateTimeHumanized(comment.createdAt) : ''}
                      </span>
                    </div>
                    <p className="min-w-0 break-words text-xs text-foreground/90 whitespace-pre-wrap mt-1 leading-normal">
                      {comment.content ?? ''}
                    </p>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
