'use client';

import { Button, Chip } from '@heroui/react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import { apiFetch } from '@/lib/api';
import { formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { acknowledgeNews } from '@/redux/news/newsThunk';
import type { NewsDetail, NewsItem } from '@/types/features/news';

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

  const needsAcknowledgment = needsNewsAcknowledgment(item);
  const isAcknowledged = isNewsAcknowledged(item);
  const isAcknowledging = acknowledgingPostId === item.id;

  const author = item.author?.name ?? 'Автор не указан';
  const dateLabel = item.createdAt ? formatDateTimeHumanized(item.createdAt) : 'Дата не указана';
  const typeStyle = getNewsTypeStyle(item.type?.value);
  const detailHref = `/news/${item.id}`;

  // Обложка берётся из ленты; если её там нет — один раз подгружаем из деталей.
  const listCover = getNewsFeedCoverUrl(item);
  const [fallbackCover, setFallbackCover] = useState<NewsDetail | null>(null);
  const coverSource = listCover ? item : fallbackCover;
  const coverUrl = coverSource ? getNewsFeedCoverUrl(coverSource) : null;
  const coverFallbackUrl = coverSource ? getNewsCoverFallbackUrl(coverSource, coverUrl) : null;
  const coverAlt = item.title ?? 'Обложка публикации';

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

  const handleAcknowledge = useCallback(async () => {
    if (!needsAcknowledgment || isAcknowledging) {
      return;
    }

    try {
      await dispatch(acknowledgeNews(item.id));
      toast.success('Статус обновлен', { description: 'Публикация отмечена как ознакомленная.' });
    } catch {
      // Ошибка уже обрабатывается apiFetch
    }
  }, [dispatch, isAcknowledging, item.id, needsAcknowledgment]);

  return (
    <article
      className={`border-default-200 bg-surface flex gap-3 rounded-2xl border p-4 shadow-sm ${
        needsAcknowledgment ? 'border-warning/40 bg-warning/5' : ''
      }`}
    >
      <div className="flex shrink-0 flex-wrap items-start gap-1.5 pt-0.5">
        <Chip size="sm" color={typeStyle.chipColor} variant="soft">
          {item.type?.label ?? 'Публикация'}
        </Chip>
        {item.isRequiredAcknowledgment ? (
          <Chip size="sm" color="warning" variant="soft">
            Требует ознакомления
          </Chip>
        ) : null}
      </div>

      <div className="min-w-0 flex-1 space-y-2">
        <h3 className="text-sm font-semibold md:text-base">
          <Link href={detailHref} className="hover:underline">
            {item.title ?? 'Без заголовка'}
          </Link>
        </h3>

        <p className="text-muted text-xs">
          {author} · {dateLabel}
        </p>

        {item.isRequiredAcknowledgment ? (
          <div className="flex flex-wrap items-center gap-2">
            {isAcknowledged ? (
              <Chip size="sm" color="success" variant="soft">
                Ознакомлен
              </Chip>
            ) : (
              <Button
                size="sm"
                variant="primary"
                isDisabled={isAcknowledging}
                onPress={handleAcknowledge}
              >
                {isAcknowledging ? 'Сохраняем...' : 'Ознакомиться'}
              </Button>
            )}
          </div>
        ) : null}

        {coverUrl ? (
          <Link href={detailHref} className="block overflow-hidden rounded-xl">
            <NewsPostCover
              src={coverUrl}
              fallbackSrc={coverFallbackUrl}
              alt={coverAlt}
              variant="feed"
              showDivider={false}
            />
          </Link>
        ) : null}

        {item.content ? (
          <p className="text-muted line-clamp-3 text-sm whitespace-pre-line">{item.content}</p>
        ) : null}

        <Link
          href={detailHref}
          className="text-muted hover:text-foreground inline-flex items-center gap-1 text-xs transition-colors"
        >
          Комментарии: {item.commentCount}
        </Link>
      </div>
    </article>
  );
}
